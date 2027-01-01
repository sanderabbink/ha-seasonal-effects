"""Keeps the current effects up to date from the clock and the configured entities."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
import logging
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    ATTR_FRIENDLY_NAME,
    STATE_ON,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
    UnitOfSpeed,
)
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_time_change,
)
from homeassistant.util import dt as dt_util
from homeassistant.util.unit_conversion import SpeedConverter

from .const import (
    ALL_THEMES,
    CONF_BEDTIME_ENTITY,
    CONF_BIRTHDAY_CALENDAR,
    CONF_BIRTHDAY_KEYWORD,
    CONF_BROWSERS,
    CONF_COUNTRY,
    CONF_DASHBOARDS,
    CONF_ICE_CREAM_ABOVE,
    CONF_LEAVES_WIND,
    CONF_CARNIVAL_STYLE,
    CONF_COUNTDOWN,
    CONF_MAIL_ENTITY,
    CONF_VACUUM_STYLE,
    DEFAULT_CARNIVAL_STYLE,
    DEFAULT_VACUUM_STYLE,
    CONF_PACKAGE_ENTITY,
    CONF_SNOW_OFF_ABOVE,
    CONF_SNOW_ON_BELOW,
    CONF_TEMPERATURE_ENTITY,
    CONF_THEMES,
    CONF_TREE_LIGHT_ENTITY,
    CONF_USERS,
    CONF_VACUUM_ENTITIES,
    CONF_WASTE_ENTITY,
    CONF_WASTE_TOMORROW_ENTITY,
    CONF_WEATHER_ENTITY,
    COUNTRY_NL,
    DEFAULT_ICE_CREAM_ABOVE,
    DEFAULT_LEAVES_WIND,
    DEFAULT_SNOW_OFF_ABOVE,
    DEFAULT_SNOW_ON_BELOW,
    SECTION_BIRTHDAY,
    SECTION_HOME,
    SECTION_SCHEDULE,
    SECTION_WEATHER,
    SIGNAL_UPDATE,
    SNOW_AUTOMATIC,
    SNOW_OFF,
    SNOW_ON,
    THEME_NONE,
    TOGGLE_BEDTIME,
    TOGGLE_HOLIDAYS,
    TOGGLE_ICE_CREAM,
    TOGGLE_LEAVES,
    TOGGLE_MAIL,
    TOGGLE_PACKAGE,
    TOGGLE_RAIN,
    TOGGLE_VACUUM,
    TOGGLE_WASTE,
    TOGGLE_WASTE_TOMORROW,
    TOGGLES,
)
from .logic import birthday_person, full_schedule, season, snow_for, theme_for, weather_for

_LOGGER = logging.getLogger(__name__)

EMPTY_STATES = ("", "none", "geen", STATE_UNKNOWN, STATE_UNAVAILABLE)


@dataclass
class EffectsState:
    """What the frontend should draw right now."""

    theme: str = THEME_NONE
    automatic_theme: str = THEME_NONE
    season: str = "winter"
    snow: bool = False
    weather: str = "none"
    waste: str | None = None
    waste_tomorrow: str | None = None
    package: bool = False
    mail: bool = False
    vacuums: list[str] = field(default_factory=list)
    ice_cream: bool = False
    bedtime: bool = False
    tree_lights: bool = False
    styles: dict[str, str] = field(default_factory=dict)
    # Per passer-by: from, to and how often per hour.
    schedule: dict[str, dict[str, Any]] = field(default_factory=dict)
    # Who has a birthday today: [{"name": "Jan", "age": 40}], age None when unknown.
    birthdays: list[dict[str, Any]] = field(default_factory=list)

    def as_attributes(self) -> dict[str, Any]:
        """Attributes for the theme sensor, read by the frontend."""
        return {
            "automatic_theme": self.automatic_theme,
            "season": self.season,
            "snow": self.snow,
            "weather": self.weather,
            "waste": self.waste,
            "waste_tomorrow": self.waste_tomorrow,
            "package": self.package,
            "mail": self.mail,
            "vacuums": self.vacuums,
            "ice_cream": self.ice_cream,
            "bedtime": self.bedtime,
            "tree_lights": self.tree_lights,
            "styles": self.styles,
            "schedule": self.schedule,
            "birthdays": self.birthdays,
        }


@dataclass(frozen=True)
class Birthday:
    """One birthday from a calendar."""

    day: date
    name: str | None
    age: int | None


def _number(value: Any) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _waste_type(state: State | None) -> str | None:
    """The waste type a sensor gives (the first, if there are more), None when nothing is collected."""
    if state is None or state.state.strip().lower() in EMPTY_STATES:
        return None
    return state.state.split(",")[0].strip().lower()


def _post_expected(state: State | None) -> bool:
    """Mail is expected: a switch-like entity that is on, or a sensor counting more than zero."""
    if state is None:
        return False
    if state.state == STATE_ON:
        return True
    number = _number(state.state)
    return number is not None and number > 0


class EffectsManager:
    """Calculates the effects and tells the entities when they change."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Set up the manager from the entry's options."""
        self.hass = hass
        self.entry = entry
        self.state = EffectsState()
        self.enabled = True
        self.override: str | None = None
        self.toggles: dict[str, bool] = dict.fromkeys(TOGGLES, True)
        self.snow_mode = SNOW_AUTOMATIC
        # What the weather says, kept apart so the in-between band works after forcing snow.
        self.auto_snow = False
        self._unsubs: list[Callable[[], None]] = []
        # Birthdays of the coming year, read from the calendars at midnight and when one changes.
        self.birthdays: list[Birthday] = []
        self._birthdays_loaded = False

    # ---------- options ----------

    @property
    def options(self) -> dict[str, Any]:
        """Data and options merged; options win."""
        return {**self.entry.data, **self.entry.options}

    def _section(self, name: str) -> dict[str, Any]:
        return self.options.get(name) or {}

    @property
    def countdown(self) -> bool:
        """Count down the last ten seconds before New Year's midnight."""
        return bool(self.options.get(CONF_COUNTDOWN, True))

    @property
    def users(self) -> list[str]:
        """User ids that see the effects; empty means everybody."""
        return list(self.options.get(CONF_USERS) or [])

    @property
    def dashboards(self) -> list[str]:
        """Dashboard url paths that show the effects; empty means every page."""
        return list(self.options.get(CONF_DASHBOARDS) or [])

    @property
    def browsers(self) -> list[str]:
        """Browser Mod browser ids that show the effects; empty means every browser."""
        return list(self.options.get(CONF_BROWSERS) or [])

    @property
    def configured(self) -> dict[str, bool]:
        """Which parts have the entities they need, so the settings card can hide the rest."""
        weather = self._section(SECTION_WEATHER)
        home = self._section(SECTION_HOME)
        has_weather = bool(weather.get(CONF_WEATHER_ENTITY))
        has_temp = has_weather or bool(weather.get(CONF_TEMPERATURE_ENTITY))
        return {
            TOGGLE_HOLIDAYS: True,
            TOGGLE_RAIN: has_weather,
            TOGGLE_LEAVES: has_weather,
            TOGGLE_WASTE: bool(home.get(CONF_WASTE_ENTITY)),
            TOGGLE_WASTE_TOMORROW: bool(home.get(CONF_WASTE_TOMORROW_ENTITY)),
            TOGGLE_PACKAGE: bool(home.get(CONF_PACKAGE_ENTITY)),
            TOGGLE_MAIL: bool(home.get(CONF_MAIL_ENTITY)),
            TOGGLE_VACUUM: bool(home.get(CONF_VACUUM_ENTITIES)),
            TOGGLE_ICE_CREAM: has_temp,
            TOGGLE_BEDTIME: bool(home.get(CONF_BEDTIME_ENTITY)),
        }

    @property
    def schedule(self) -> dict[str, dict[str, Any]]:
        """Between which times each passer-by comes by, and how often per hour."""
        return full_schedule(self._section(SECTION_SCHEDULE))

    @property
    def country(self) -> str:
        """The country whose holidays are used."""
        return self.options.get(CONF_COUNTRY, COUNTRY_NL)

    def _watched_entities(self) -> list[str]:
        weather = self._section(SECTION_WEATHER)
        home = self._section(SECTION_HOME)
        ids = [
            weather.get(CONF_WEATHER_ENTITY),
            weather.get(CONF_TEMPERATURE_ENTITY),
            home.get(CONF_WASTE_ENTITY),
            home.get(CONF_WASTE_TOMORROW_ENTITY),
            home.get(CONF_PACKAGE_ENTITY),
            home.get(CONF_MAIL_ENTITY),
            home.get(CONF_BEDTIME_ENTITY),
            home.get(CONF_TREE_LIGHT_ENTITY),
            *self._calendars(),
            *(home.get(CONF_VACUUM_ENTITIES) or []),
        ]
        return [i for i in ids if i]

    # ---------- life cycle ----------

    @callback
    def async_start(self) -> None:
        """Start listening and calculate the first state."""
        self._unsubs.append(
            async_track_time_change(self.hass, self._handle_time, second=5)
        )
        watched = self._watched_entities()
        if watched:
            self._unsubs.append(
                async_track_state_change_event(self.hass, watched, self._handle_state)
            )
        if self._calendars():
            self._unsubs.append(
                async_track_time_change(self.hass, self._handle_midnight, hour=0, minute=0, second=1)
            )
            self._unsubs.append(
                async_track_state_change_event(self.hass, self._calendars(), self._handle_calendar)
            )
            self.entry.async_create_background_task(
                self.hass, self.async_refresh_birthdays(), "seasonal_effects birthdays"
            )
        self.async_update()

    @callback
    def async_stop(self) -> None:
        """Stop listening."""
        while self._unsubs:
            self._unsubs.pop()()

    @callback
    def _handle_time(self, _now: Any) -> None:
        self.async_update()

    @callback
    def _handle_state(self, _event: Event[EventStateChangedData]) -> None:
        self.async_update()

    @callback
    def _handle_midnight(self, _now: Any) -> None:
        self.entry.async_create_background_task(
            self.hass, self.async_refresh_birthdays(), "seasonal_effects birthdays"
        )

    @callback
    def _handle_calendar(self, event: Event[EventStateChangedData]) -> None:
        old, new = event.data["old_state"], event.data["new_state"]
        # Only when an event starts or ends, or the calendar comes back: not on every attribute.
        if old is None or new is None or old.state != new.state:
            self._handle_midnight(None)

    def _calendars(self) -> list[str]:
        """The birthday calendars (0.3.0 and older had one)."""
        value = self._section(SECTION_BIRTHDAY).get(CONF_BIRTHDAY_CALENDAR)
        if not value:
            return []
        return [value] if isinstance(value, str) else list(value)

    async def async_refresh_birthdays(self) -> None:
        """Read the birthdays of the coming year from every calendar."""
        keyword = (self._section(SECTION_BIRTHDAY).get(CONF_BIRTHDAY_KEYWORD) or "").strip().lower()
        start = dt_util.start_of_local_day()
        found: list[Birthday] = []
        loaded = False
        for entity_id in self._calendars():
            try:
                response = await self.hass.services.async_call(
                    "calendar",
                    "get_events",
                    {"entity_id": entity_id, "start_date_time": start, "end_date_time": start + timedelta(days=367)},
                    blocking=True,
                    return_response=True,
                )
            except HomeAssistantError as err:
                _LOGGER.debug("Could not read the birthdays in %s: %s", entity_id, err)
                continue
            except Exception:  # noqa: BLE001 - one bad calendar must not stop the others
                _LOGGER.exception("Could not read the birthdays in %s", entity_id)
                continue
            loaded = True
            for item in (response or {}).get(entity_id, {}).get("events", []):
                title = str(item.get("summary") or "")
                text = f"{title} {item.get('description') or ''}".lower()
                if keyword and keyword not in text:
                    continue
                day = _event_day(item.get("start"))
                if day is None:
                    continue
                name, age = birthday_person(title, day.year)
                found.append(Birthday(day, name, age))
        self.birthdays = sorted(set(found), key=lambda b: (b.day, b.name or ""))
        self._birthdays_loaded = loaded
        self.async_update()
        # The next-birthday sensor follows the list, also when today's theme does not change.
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    @property
    def calendars(self) -> list[str]:
        """The birthday calendars."""
        return self._calendars()

    @property
    def has_birthday_calendars(self) -> bool:
        """Whether any birthday calendar is set."""
        return bool(self._calendars())

    def upcoming_birthdays(self, today: date) -> list[Birthday]:
        """The coming birthdays with a name, today first."""
        return [b for b in self.birthdays if b.name and b.day >= today]

    # ---------- calculation ----------

    def _state(self, entity_id: str | None):
        return self.hass.states.get(entity_id) if entity_id else None

    def _birthday(self, today: date) -> bool:
        if self._birthdays_loaded:
            return any(b.day == today for b in self.birthdays)
        # The calendars could not be read (yet): go by whether one has an event now.
        keyword = (self._section(SECTION_BIRTHDAY).get(CONF_BIRTHDAY_KEYWORD) or "").strip().lower()
        for entity_id in self._calendars():
            cal = self._state(entity_id)
            if cal is None or cal.state != STATE_ON:
                continue
            if not keyword or keyword in str(cal.attributes.get("message") or "").lower():
                return True
        return False

    def _wind_kmh(self, attrs: dict[str, Any], key: str) -> float | None:
        value = _number(attrs.get(key))
        if value is None:
            return None
        unit = attrs.get("wind_speed_unit") or UnitOfSpeed.KILOMETERS_PER_HOUR
        try:
            return SpeedConverter.convert(value, unit, UnitOfSpeed.KILOMETERS_PER_HOUR)
        except Exception:  # noqa: BLE001 - unknown unit: use the number as it is
            return value

    @callback
    def async_update(self) -> None:
        """Recalculate everything and notify the entities when something changed."""
        opts = self.options
        weather_opts = self._section(SECTION_WEATHER)
        home = self._section(SECTION_HOME)
        now = dt_util.now()
        southern = (self.hass.config.latitude or 0) < 0
        current_season = season(now.date(), southern)

        on = self.toggles
        automatic = theme_for(
            now,
            self.country,
            opts.get(CONF_THEMES, ALL_THEMES),
            birthday=self._birthday(now.date()),
        ) if on[TOGGLE_HOLIDAYS] else THEME_NONE

        weather = self._state(weather_opts.get(CONF_WEATHER_ENTITY))
        condition = weather.state if weather else None
        wattrs = dict(weather.attributes) if weather else {}
        temp_state = self._state(weather_opts.get(CONF_TEMPERATURE_ENTITY))
        temperature = (
            _number(temp_state.state) if temp_state else _number(wattrs.get("temperature"))
        )

        if weather or temp_state:
            self.auto_snow = snow_for(
                self.auto_snow,
                current_season,
                condition,
                temperature,
                weather_opts.get(CONF_SNOW_ON_BELOW, DEFAULT_SNOW_ON_BELOW),
                weather_opts.get(CONF_SNOW_OFF_ABOVE, DEFAULT_SNOW_OFF_ABOVE),
            )
        else:
            self.auto_snow = False
        snow = {SNOW_ON: True, SNOW_OFF: False}.get(self.snow_mode, self.auto_snow)
        weather_effect = weather_for(
            condition,
            current_season,
            self._wind_kmh(wattrs, "wind_speed"),
            self._wind_kmh(wattrs, "wind_gust_speed"),
            weather_opts.get(CONF_LEAVES_WIND, DEFAULT_LEAVES_WIND),
            rain=on[TOGGLE_RAIN],
            leaves=on[TOGGLE_LEAVES],
        )

        package_state = self._state(home.get(CONF_PACKAGE_ENTITY))
        mail_state = self._state(home.get(CONF_MAIL_ENTITY))
        vacuums = []
        for entity_id in home.get(CONF_VACUUM_ENTITIES) or []:
            vac = self._state(entity_id)
            if on[TOGGLE_VACUUM] and vac and vac.state == "cleaning":
                vacuums.append(str(vac.attributes.get(ATTR_FRIENDLY_NAME) or entity_id))

        bedtime = self._state(home.get(CONF_BEDTIME_ENTITY))
        tree = self._state(home.get(CONF_TREE_LIGHT_ENTITY))
        ice_above = home.get(CONF_ICE_CREAM_ABOVE, DEFAULT_ICE_CREAM_ABOVE)

        new = EffectsState(
            theme=self.override or automatic,
            automatic_theme=automatic,
            season=current_season,
            snow=snow,
            weather=weather_effect,
            waste=_waste_type(self._state(home.get(CONF_WASTE_ENTITY))) if on[TOGGLE_WASTE] else None,
            waste_tomorrow=_waste_type(self._state(home.get(CONF_WASTE_TOMORROW_ENTITY)))
            if on[TOGGLE_WASTE_TOMORROW]
            else None,
            package=on[TOGGLE_PACKAGE] and bool(package_state and package_state.state == STATE_ON),
            mail=on[TOGGLE_MAIL] and _post_expected(mail_state),
            vacuums=vacuums,
            ice_cream=on[TOGGLE_ICE_CREAM] and temperature is not None and temperature >= ice_above,
            bedtime=on[TOGGLE_BEDTIME] and bool(bedtime and bedtime.state == STATE_ON),
            tree_lights=bool(tree and tree.state == STATE_ON),
            birthdays=[
                {"name": b.name, "age": b.age}
                for b in self.birthdays
                if b.day == now.date() and b.name
            ],
            styles={
                "vacuum": home.get(CONF_VACUUM_STYLE, DEFAULT_VACUUM_STYLE),
                "carnival": self.options.get(CONF_CARNIVAL_STYLE, DEFAULT_CARNIVAL_STYLE),
            },
            schedule=self.schedule,
        )
        if new != self.state:
            self.state = new
            async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    @callback
    def async_set_enabled(self, enabled: bool) -> None:
        """Turn all effects on or off."""
        self.enabled = enabled
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    @callback
    def async_set_toggle(self, key: str, on: bool) -> None:
        """Turn one part of the effects on or off."""
        self.toggles[key] = on
        self.async_update()
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    @callback
    def async_set_snow_mode(self, mode: str) -> None:
        """Snow automatic, always on or off."""
        self.snow_mode = mode
        self.async_update()
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")

    @callback
    def async_set_override(self, theme: str | None) -> None:
        """Force a theme, or None to follow the calendar again."""
        self.override = theme
        self.async_update()
        async_dispatcher_send(self.hass, f"{SIGNAL_UPDATE}_{self.entry.entry_id}")


def _event_day(value: Any) -> date | None:
    """The local day an event starts: a date for all-day events, a datetime otherwise."""
    if isinstance(value, datetime):
        return dt_util.as_local(value).date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        if parsed := dt_util.parse_datetime(value):
            return dt_util.as_local(parsed).date()
        return dt_util.parse_date(value)
    return None
