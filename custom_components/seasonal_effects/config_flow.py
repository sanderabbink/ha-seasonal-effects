"""Config and options flow for Seasonal Effects."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.data_entry_flow import section
from homeassistant.helpers import device_registry as dr, selector

from .const import (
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
    CONF_PER_HOUR,
    CONF_VACUUM_STYLE,
    CARNIVAL_STYLES,
    DEFAULT_CARNIVAL_STYLE,
    DEFAULT_VACUUM_STYLE,
    VACUUM_STYLES,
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
    BROWSER_MOD_DOMAIN,
    COUNTRIES,
    COUNTRY_GENERIC,
    COUNTRY_NL,
    COUNTRY_THEMES,
    DEFAULT_ICE_CREAM_ABOVE,
    DEFAULT_LEAVES_WIND,
    DEFAULT_SNOW_OFF_ABOVE,
    DEFAULT_SNOW_ON_BELOW,
    DEFAULT_SCHEDULE,
    DOMAIN,
    MAX_PER_HOUR,
    SECTION_BIRTHDAY,
    SECTION_HOME,
    SECTION_SCHEDULE,
    SECTION_WEATHER,
)
from .logic import full_schedule


async def _user_options(hass: HomeAssistant) -> list[selector.SelectOptionDict]:
    users = await hass.auth.async_get_users()
    return [
        selector.SelectOptionDict(value=u.id, label=u.name or u.id)
        for u in sorted(users, key=lambda u: (u.name or "").lower())
        if u.is_active and not u.system_generated
    ]


def _dashboard_options(hass: HomeAssistant) -> list[selector.SelectOptionDict]:
    """The dashboards Home Assistant knows, by url path."""
    options: list[selector.SelectOptionDict] = []
    try:
        from homeassistant.components.lovelace.const import LOVELACE_DATA  # noqa: PLC0415

        dashboards = hass.data[LOVELACE_DATA].dashboards
    except Exception:  # noqa: BLE001 - the dashboard list is a nicety; never break the form
        return options
    for url_path, dashboard in dashboards.items():
        config = getattr(dashboard, "config", None) or {}
        path = url_path or "lovelace"
        title = config.get("title") or ("Overview" if url_path is None else path)
        options.append(selector.SelectOptionDict(value=path, label=f"{title} (/{path})"))
    return sorted(options, key=lambda o: o["label"].lower())


def _browser_options(hass: HomeAssistant) -> list[selector.SelectOptionDict]:
    """Browsers registered with Browser Mod, by browser id."""
    options = []
    registry = dr.async_get(hass)
    devices = [
        device
        for entry in hass.config_entries.async_entries(BROWSER_MOD_DOMAIN)
        for device in dr.async_entries_for_config_entry(registry, entry.entry_id)
    ]
    for device in devices:
        # Identifiers are usually (domain, id), but some integrations use more parts.
        for identifier in device.identifiers:
            if len(identifier) >= 2 and identifier[0] == BROWSER_MOD_DOMAIN:
                browser_id = str(identifier[1])
                name = device.name_by_user or device.name or browser_id
                label = name if name == browser_id else f"{name} ({browser_id})"
                options.append(selector.SelectOptionDict(value=browser_id, label=label))
    return sorted(options, key=lambda o: o["label"].lower())


def _multi_selector(
    options: list[selector.SelectOptionDict], custom: bool = False
) -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=options,
            multiple=True,
            custom_value=custom,
            mode=selector.SelectSelectorMode.DROPDOWN,
        )
    )


def _users_selector(options: list[selector.SelectOptionDict]) -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=options, multiple=True, mode=selector.SelectSelectorMode.DROPDOWN
        )
    )


def _country_selector() -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=COUNTRIES,
            translation_key=CONF_COUNTRY,
            mode=selector.SelectSelectorMode.LIST,
        )
    )


def _entity(domain: str | list[str], multiple: bool = False) -> selector.EntitySelector:
    return selector.EntitySelector(
        selector.EntitySelectorConfig(domain=domain, multiple=multiple)
    )


def _number(
    minimum: float, maximum: float, step: float, unit: str | None
) -> selector.NumberSelector:
    return selector.NumberSelector(
        selector.NumberSelectorConfig(
            min=minimum,
            max=maximum,
            step=step,
            mode=selector.NumberSelectorMode.BOX,
            **({"unit_of_measurement": unit} if unit else {}),
        )
    )


def _style(key: str, styles: list[str]) -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=styles, translation_key=key, mode=selector.SelectSelectorMode.DROPDOWN
        )
    )


def _optional(key: str, values: dict[str, Any]) -> vol.Optional:
    """An optional field that keeps its current value, and can also be emptied."""
    if values.get(key):
        return vol.Optional(key, description={"suggested_value": values[key]})
    return vol.Optional(key)


class SeasonalEffectsConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up Seasonal Effects."""

    VERSION = 1
    # 1.2: the Flemish Community Day theme was added to the Belgian calendar.
    MINOR_VERSION = 2

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Choose the country and who sees the effects."""
        if user_input is not None:
            country = user_input[CONF_COUNTRY]
            return self.async_create_entry(
                title="Seasonal Effects",
                data={},
                options={
                    CONF_COUNTRY: country,
                    CONF_USERS: user_input.get(CONF_USERS, []),
                    CONF_THEMES: list(COUNTRY_THEMES[country]),
                },
            )

        # Start with the calendar of the country Home Assistant is set to, if there is one.
        home = (self.hass.config.country or "").lower()
        default_country = home if home in COUNTRIES and home != COUNTRY_GENERIC else COUNTRY_GENERIC
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_COUNTRY, default=default_country): _country_selector(),
                    vol.Optional(CONF_USERS): _users_selector(await _user_options(self.hass)),
                }
            ),
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        """Options."""
        return SeasonalEffectsOptionsFlow()


class SeasonalEffectsOptionsFlow(OptionsFlow):
    """Change what is shown and which entities are followed, one part at a time."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Pick the part to change."""
        return self.async_show_menu(
            step_id="init", menu_options=["general", "holidays", "birthdays", "weather", "home", "schedule"]
        )

    @property
    def _opts(self) -> dict[str, Any]:
        return dict(self.config_entry.options)

    def _save(self, changes: dict[str, Any]) -> ConfigFlowResult:
        return self.async_create_entry(data={**self._opts, **changes})

    async def async_step_general(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Who sees the effects, and where."""
        opts = self._opts
        if user_input is not None:
            changes = {
                CONF_USERS: user_input.get(CONF_USERS, []),
                CONF_DASHBOARDS: user_input.get(CONF_DASHBOARDS, []),
            }
            if CONF_BROWSERS in user_input or not _browser_options(self.hass):
                changes[CONF_BROWSERS] = user_input.get(CONF_BROWSERS, [])
            return self._save(changes)

        # Only with Browser Mod: pick the screens by name.
        browsers = {}
        if browser_options := _browser_options(self.hass):
            known = {o["value"] for o in browser_options}
            browsers[
                vol.Optional(
                    CONF_BROWSERS,
                    default=[b for b in opts.get(CONF_BROWSERS, []) if b in known],
                )
            ] = _multi_selector(browser_options)

        return self.async_show_form(
            step_id="general",
            data_schema=vol.Schema(
                {
                    vol.Optional(
                        CONF_USERS, default=opts.get(CONF_USERS, [])
                    ): _users_selector(await _user_options(self.hass)),
                    vol.Optional(
                        CONF_DASHBOARDS, default=opts.get(CONF_DASHBOARDS, [])
                    ): _multi_selector(_dashboard_options(self.hass), custom=True),
                    **browsers,
                }
            ),
        )

    async def async_step_holidays(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The holiday calendar, the themes, the countdown and the carnival float."""
        opts = self._opts
        country = opts.get(CONF_COUNTRY, COUNTRY_NL)
        if user_input is not None:
            changes = dict(user_input)
            # Another country has other themes: start with all of that country's themes.
            if changes[CONF_COUNTRY] != country:
                changes[CONF_THEMES] = list(COUNTRY_THEMES[changes[CONF_COUNTRY]])
            return self._save(changes)

        available = COUNTRY_THEMES[country]
        themes = [t for t in opts.get(CONF_THEMES, available) if t in available]
        return self.async_show_form(
            step_id="holidays",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_COUNTRY, default=country): _country_selector(),
                    vol.Optional(CONF_THEMES, default=themes): selector.SelectSelector(
                        selector.SelectSelectorConfig(
                            options=available,
                            multiple=True,
                            translation_key=CONF_THEMES,
                            mode=selector.SelectSelectorMode.LIST,
                        )
                    ),
                    vol.Optional(
                        CONF_COUNTDOWN, default=opts.get(CONF_COUNTDOWN, True)
                    ): selector.BooleanSelector(),
                    vol.Optional(
                        CONF_CARNIVAL_STYLE,
                        default=opts.get(CONF_CARNIVAL_STYLE, DEFAULT_CARNIVAL_STYLE),
                    ): _style(CONF_CARNIVAL_STYLE, CARNIVAL_STYLES),
                }
            ),
        )

    async def async_step_birthdays(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The birthday calendars and the keyword."""
        if user_input is not None:
            return self._save({SECTION_BIRTHDAY: user_input})
        birthday = dict(self._opts.get(SECTION_BIRTHDAY) or {})
        # 0.3.0 and older had one birthday calendar; the field now takes several.
        if isinstance(birthday.get(CONF_BIRTHDAY_CALENDAR), str):
            birthday[CONF_BIRTHDAY_CALENDAR] = [birthday[CONF_BIRTHDAY_CALENDAR]]
        return self.async_show_form(
            step_id="birthdays",
            data_schema=vol.Schema(
                {
                    _optional(CONF_BIRTHDAY_CALENDAR, birthday): _entity("calendar", multiple=True),
                    _optional(CONF_BIRTHDAY_KEYWORD, birthday): selector.TextSelector(),
                }
            ),
        )

    async def async_step_weather(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Weather entity, snow limits and leaves."""
        if user_input is not None:
            return self._save({SECTION_WEATHER: user_input})
        weather = self._opts.get(SECTION_WEATHER) or {}
        return self.async_show_form(
            step_id="weather",
            data_schema=vol.Schema(
                {
                    _optional(CONF_WEATHER_ENTITY, weather): _entity("weather"),
                    _optional(CONF_TEMPERATURE_ENTITY, weather): _entity("sensor"),
                    vol.Optional(
                        CONF_SNOW_ON_BELOW,
                        default=weather.get(CONF_SNOW_ON_BELOW, DEFAULT_SNOW_ON_BELOW),
                    ): _number(-20, 20, 0.5, "°C"),
                    vol.Optional(
                        CONF_SNOW_OFF_ABOVE,
                        default=weather.get(CONF_SNOW_OFF_ABOVE, DEFAULT_SNOW_OFF_ABOVE),
                    ): _number(-20, 25, 0.5, "°C"),
                    vol.Optional(
                        CONF_LEAVES_WIND,
                        default=weather.get(CONF_LEAVES_WIND, DEFAULT_LEAVES_WIND),
                    ): _number(5, 120, 1, "km/h"),
                }
            ),
        )

    async def async_step_home(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """What passes by now and then."""
        if user_input is not None:
            return self._save({SECTION_HOME: user_input})
        home = self._opts.get(SECTION_HOME) or {}
        return self.async_show_form(
            step_id="home",
            data_schema=vol.Schema(
                {
                    _optional(CONF_WASTE_ENTITY, home): _entity("sensor"),
                    _optional(CONF_WASTE_TOMORROW_ENTITY, home): _entity("sensor"),
                    _optional(CONF_PACKAGE_ENTITY, home): _entity(["binary_sensor", "input_boolean"]),
                    _optional(CONF_MAIL_ENTITY, home): _entity(
                        ["binary_sensor", "input_boolean", "sensor"]
                    ),
                    _optional(CONF_VACUUM_ENTITIES, home): _entity("vacuum", multiple=True),
                    vol.Optional(
                        CONF_VACUUM_STYLE,
                        default=home.get(CONF_VACUUM_STYLE, DEFAULT_VACUUM_STYLE),
                    ): _style(CONF_VACUUM_STYLE, VACUUM_STYLES),
                    vol.Optional(
                        CONF_ICE_CREAM_ABOVE,
                        default=home.get(CONF_ICE_CREAM_ABOVE, DEFAULT_ICE_CREAM_ABOVE),
                    ): _number(10, 45, 0.5, "°C"),
                    _optional(CONF_BEDTIME_ENTITY, home): _entity(
                        ["input_boolean", "binary_sensor", "switch"]
                    ),
                    _optional(CONF_TREE_LIGHT_ENTITY, home): _entity(["light", "switch"]),
                }
            ),
        )

    async def async_step_schedule(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Between which times each passer-by comes by, and how often."""
        if user_input is not None:
            return self._save({SECTION_SCHEDULE: full_schedule(user_input)})
        current = full_schedule(self._opts.get(SECTION_SCHEDULE))
        return self.async_show_form(
            step_id="schedule",
            data_schema=vol.Schema(
                {
                    vol.Required(key): section(
                        vol.Schema(
                            {
                                vol.Required(name, default=value): _number(
                                    min(1, DEFAULT_SCHEDULE[key][CONF_PER_HOUR]), MAX_PER_HOUR, 1, None
                                )
                                if name == CONF_PER_HOUR
                                else selector.TimeSelector()
                                for name, value in values.items()
                            }
                        ),
                        {"collapsed": False},
                    )
                    for key, values in current.items()
                }
            ),
        )
