"""Selects: the theme (follow the calendar or force one) and snow (automatic, on or off)."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from . import SeasonalEffectsConfigEntry
from .const import ALL_THEMES, SNOW_AUTOMATIC, SNOW_MODES, THEME_NONE
from .entity import SeasonalEffectsEntity

AUTOMATIC = "automatic"


async def async_setup_entry(
    hass: HomeAssistant,
    entry: SeasonalEffectsConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the select."""
    async_add_entities([ThemeSelect(entry.runtime_data), SnowSelect(entry.runtime_data)])


class ThemeSelect(SeasonalEffectsEntity, SelectEntity, RestoreEntity):
    """Automatic, or one fixed theme."""

    _attr_options = [AUTOMATIC, THEME_NONE, *ALL_THEMES]

    def __init__(self, manager) -> None:
        """Initialise the select."""
        super().__init__(manager, "theme_mode")

    async def async_added_to_hass(self) -> None:
        """Restore the last choice."""
        await super().async_added_to_hass()
        last = await self.async_get_last_state()
        if last and last.state in self._attr_options and last.state != AUTOMATIC:
            self.manager.async_set_override(last.state)

    @property
    def current_option(self) -> str:
        """The current choice."""
        return self.manager.override or AUTOMATIC

    async def async_select_option(self, option: str) -> None:
        """Choose automatic or a fixed theme."""
        self.manager.async_set_override(None if option == AUTOMATIC else option)


class SnowSelect(SeasonalEffectsEntity, SelectEntity, RestoreEntity):
    """Snow: automatic (by the weather), always on, or off."""

    _attr_options = SNOW_MODES

    def __init__(self, manager) -> None:
        """Initialise the select."""
        super().__init__(manager, "snow_mode")

    async def async_added_to_hass(self) -> None:
        """Restore the last choice."""
        await super().async_added_to_hass()
        last = await self.async_get_last_state()
        if last and last.state in SNOW_MODES and last.state != SNOW_AUTOMATIC:
            self.manager.async_set_snow_mode(last.state)

    @property
    def current_option(self) -> str:
        """The current choice."""
        return self.manager.snow_mode

    async def async_select_option(self, option: str) -> None:
        """Choose automatic, on or off."""
        self.manager.async_set_snow_mode(option)
