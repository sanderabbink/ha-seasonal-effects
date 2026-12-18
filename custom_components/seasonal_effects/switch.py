"""Master switch for all effects."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import STATE_OFF
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from . import SeasonalEffectsConfigEntry
from .entity import SeasonalEffectsEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: SeasonalEffectsConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the switch."""
    async_add_entities([EffectsSwitch(entry.runtime_data)])


class EffectsSwitch(SeasonalEffectsEntity, SwitchEntity, RestoreEntity):
    """Turns all animations on or off."""

    def __init__(self, manager) -> None:
        """Initialise the switch."""
        super().__init__(manager, "effects")

    async def async_added_to_hass(self) -> None:
        """Restore the last state."""
        await super().async_added_to_hass()
        if (last := await self.async_get_last_state()) and last.state == STATE_OFF:
            self.manager.async_set_enabled(False)

    @property
    def is_on(self) -> bool:
        """Whether the effects are shown."""
        return self.manager.enabled

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Show the effects."""
        self.manager.async_set_enabled(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Hide the effects."""
        self.manager.async_set_enabled(False)
