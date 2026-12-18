"""Theme sensor: the holiday theme of today, with everything the frontend draws as attributes."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import SeasonalEffectsConfigEntry
from .const import ALL_THEMES, THEME_NONE
from .entity import SeasonalEffectsEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: SeasonalEffectsConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the theme sensor."""
    async_add_entities([ThemeSensor(entry.runtime_data)])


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
