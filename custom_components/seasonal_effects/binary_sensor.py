"""Snow binary sensor, so automations can use it too."""

from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.const import STATE_ON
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
    """Add the snow sensor."""
    async_add_entities([SnowSensor(entry.runtime_data)])


class SnowSensor(SeasonalEffectsEntity, BinarySensorEntity, RestoreEntity):
    """On when it snows on the screen."""

    def __init__(self, manager) -> None:
        """Initialise the sensor."""
        super().__init__(manager, "snow")

    async def async_added_to_hass(self) -> None:
        """Restore the last state: between the two temperature limits the snow keeps its state."""
        await super().async_added_to_hass()
        if (last := await self.async_get_last_state()) and last.state == STATE_ON:
            if not self.manager.state.snow:
                self.manager.state.snow = True
                self.manager.async_update()

    @property
    def is_on(self) -> bool:
        """Whether it snows."""
        return self.manager.state.snow
