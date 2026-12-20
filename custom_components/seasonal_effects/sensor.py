"""Theme sensor: the holiday theme of today, with everything the frontend draws as attributes."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import SeasonalEffectsConfigEntry
from .const import ALL_THEMES, CONF_THEMES, THEME_BIRTHDAY, THEME_NONE
from .entity import SeasonalEffectsEntity
from .logic import next_theme


async def async_setup_entry(
    hass: HomeAssistant,
    entry: SeasonalEffectsConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the theme sensor."""
    async_add_entities([ThemeSensor(entry.runtime_data), NextThemeSensor(entry.runtime_data)])


class ThemeSensor(SeasonalEffectsEntity, SensorEntity):
    """The current theme."""

    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = [THEME_NONE, *ALL_THEMES]
    # The frontend reads these; they change often and are of no use in the history.
    _unrecorded_attributes = frozenset(
        {"automatic_theme", "season", "snow", "weather", "waste", "package", "mail",
         "vacuums", "ice_cream", "bedtime", "tree_lights", "styles", "enabled"}
    )

    def __init__(self, manager) -> None:
        """Initialise the sensor."""
        super().__init__(manager, "theme")

    @property
    def native_value(self) -> str:
        """The theme."""
        return self.manager.state.theme

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Everything the frontend needs."""
        return {**self.manager.state.as_attributes(), "enabled": self.manager.enabled}


class NextThemeSensor(SeasonalEffectsEntity, SensorEntity):
    """The next holiday, for countdowns: "6 nights until Christmas"."""

    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = [THEME_NONE, *(t for t in ALL_THEMES if t != THEME_BIRTHDAY)]

    def __init__(self, manager) -> None:
        """Initialise the sensor."""
        super().__init__(manager, "next_theme")
        self._value = THEME_NONE
        self._attrs: dict[str, Any] = {}

    async def async_added_to_hass(self) -> None:
        """Work it out now, and again when a theme can start or end."""
        await super().async_added_to_hass()
        self._calculate()
        self.async_on_remove(
            async_track_time_change(self.hass, self._tick, hour=[0, 1, 16, 18, 21], minute=0, second=5)
        )

    @callback
    def _tick(self, _now: datetime) -> None:
        self._calculate()
        self.async_write_ha_state()

    @callback
    def _handle_update(self) -> None:
        # Options or the switches changed: the enabled themes may be different.
        self._calculate()
        super()._handle_update()

    def _calculate(self) -> None:
        now = dt_util.now()
        found = next_theme(now, self.manager.country, self.manager.options.get(CONF_THEMES))
        if found is None:
            self._value, self._attrs = THEME_NONE, {}
            return
        theme, starts, day = found
        self._value = theme
        self._attrs = {"starts": starts.isoformat(), "date": day.isoformat(), "days": (day - now.date()).days}

    @property
    def native_value(self) -> str:
        """The next theme."""
        return self._value

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """When it starts, the day itself and the days until then."""
        return self._attrs
