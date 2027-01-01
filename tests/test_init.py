"""Tests for setup, the config flow, the entities and the websocket command."""

from unittest.mock import patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.setup import async_setup_component

from custom_components.seasonal_effects.const import DOMAIN

pytestmark = pytest.mark.usefixtures("enable_custom_integrations")


@pytest.fixture(autouse=True)
async def _frontend(hass: HomeAssistant):
    """The integration needs http and frontend; frontend is slow, so it is mocked."""
    await async_setup_component(hass, "http", {})
    with patch("custom_components.seasonal_effects.add_extra_js_url") as add, patch(
        "custom_components.seasonal_effects.remove_extra_js_url"
    ):
        hass.config.components.add("frontend")
        yield add
        # Unload while the frontend is still mocked.
        for entry in hass.config_entries.async_entries("seasonal_effects"):
            await hass.config_entries.async_unload(entry.entry_id)


async def _setup(hass: HomeAssistant, options: dict) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, title="Seasonal Effects", data={}, options=options)
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_config_flow(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": config_entries.SOURCE_USER}
    )
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"country": "generic"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["options"]["country"] == "generic"
    assert "sinterklaas" not in result["options"]["themes"]


async def test_options_flow(hass: HomeAssistant) -> None:
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": ["christmas"]})
    async def part(step: str, data: dict) -> None:
        result = await hass.config_entries.options.async_init(entry.entry_id)
        assert result["type"] is FlowResultType.MENU
        result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": step})
        assert result["step_id"] == step
        result = await hass.config_entries.options.async_configure(result["flow_id"], data)
        assert result["type"] is FlowResultType.CREATE_ENTRY
        await hass.async_block_till_done()

    await part("holidays", {"country": "nl", "themes": ["christmas", "easter"], "countdown": False,
                            "carnival_style": "band"})
    assert entry.options["themes"] == ["christmas", "easter"]
    assert entry.options["countdown"] is False
    await part("weather", {"weather_entity": "weather.home", "snow_on_below": 4,
                           "snow_off_above": 6, "leaves_wind": 30})
    assert entry.options["weather"]["weather_entity"] == "weather.home"
    await part("home", {"ice_cream_above": 25, "vacuum_style": "cat"})
    await part("birthdays", {"birthday_calendar": ["calendar.family"]})
    await part("general", {"users": [], "dashboards": ["keuken"]})
    # Each part keeps the others.
    assert entry.options["themes"] == ["christmas", "easter"]
    assert entry.options["home"]["vacuum_style"] == "cat"
    assert entry.options["birthday"]["birthday_calendar"] == ["calendar.family"]
    assert entry.options["dashboards"] == ["keuken"]
    # Another holiday calendar turns on all of its themes.
    await part("holidays", {"country": "de", "themes": ["christmas"], "countdown": True,
                            "carnival_style": "band"})
    assert entry.options["country"] == "de"
    assert "carnival" in entry.options["themes"] and "kings_day" not in entry.options["themes"]


async def test_entities_follow_states(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, hass_ws_client, _frontend
) -> None:
    entry = await _setup(
        hass,
        {
            "country": "nl",
            "users": [],
            "themes": ["christmas", "sinterklaas"],
            "weather": {"weather_entity": "weather.home"},
            "home": {"waste_entity": "sensor.waste", "vacuum_entities": ["vacuum.robbie"],
                     "tree_light_entity": "light.tree"},
        },
    )
    # Connect before moving the clock, or the test token would be issued "in the future".
    client = await hass_ws_client(hass)
    await hass.config.async_set_time_zone("Europe/Amsterdam")
    freezer.move_to("2026-12-18 10:00:00+01:00")
    hass.states.async_set("sensor.waste", "papier")
    hass.states.async_set("vacuum.robbie", "cleaning", {"friendly_name": "Robbie"})
    hass.states.async_set("light.tree", "on")
    hass.states.async_set("weather.home", "snowy", {"temperature": 1, "wind_speed": 10})
    await hass.async_block_till_done()
    _frontend.assert_called_once()

    theme = hass.states.get("sensor.seasonal_effects_theme")
    assert theme.state == "christmas"
    assert theme.attributes["snow"] is True
    assert theme.attributes["waste"] == "papier"
    assert theme.attributes["vacuums"] == ["Robbie"]
    assert theme.attributes["tree_lights"] is True
    assert hass.states.get("binary_sensor.seasonal_effects_snow").state == "on"

    # Warmer, but between the limits: the snow stays.
    hass.states.async_set("weather.home", "cloudy", {"temperature": 5})
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.seasonal_effects_snow").state == "on"
    hass.states.async_set("weather.home", "cloudy", {"temperature": 7})
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.seasonal_effects_snow").state == "off"

    # Force a theme, then back to automatic.
    await hass.services.async_call(
        "select", "select_option",
        {"entity_id": "select.seasonal_effects_theme_mode", "option": "easter"}, blocking=True,
    )
    assert hass.states.get("sensor.seasonal_effects_theme").state == "easter"
    await hass.services.async_call(
        "select", "select_option",
        {"entity_id": "select.seasonal_effects_theme_mode", "option": "automatic"}, blocking=True,
    )
    assert hass.states.get("sensor.seasonal_effects_theme").state == "christmas"

    # Master switch.
    await hass.services.async_call(
        "switch", "turn_off", {"entity_id": "switch.seasonal_effects_effects"}, blocking=True
    )
    assert hass.states.get("sensor.seasonal_effects_theme").attributes["enabled"] is False

    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    msg = await client.receive_json()
    assert msg["success"]
    result = msg["result"]
    assert result["active"] is True
    assert result["entity_id"] == "sensor.seasonal_effects_theme"
    assert result["dashboards"] == [] and result["browsers"] == []
    assert result["entities"]["snow_mode"] == "select.seasonal_effects_snow"
    assert "snow" not in result["entities"]
    assert result["entities"]["theme_mode"] == "select.seasonal_effects_theme_mode"
    assert result["configured"]["waste"] is True
    assert result["configured"]["package"] is False

    assert await hass.config_entries.async_unload(entry.entry_id)


async def test_websocket_other_user(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, {"country": "nl", "users": ["somebody-else"], "themes": []})
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    msg = await client.receive_json()
    assert msg["result"]["active"] is False


async def test_dashboards_and_browsers(hass: HomeAssistant, hass_ws_client) -> None:
    from homeassistant.helpers import device_registry as dr

    browser_entry = MockConfigEntry(domain="browser_mod")
    browser_entry.add_to_hass(hass)
    dr.async_get(hass).async_get_or_create(
        config_entry_id=browser_entry.entry_id,
        identifiers={("browser_mod", "kitchen-123")},
        name="kitchen-123",
    )
    hass.config.components.add("browser_mod")
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": []})

    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "general"})
    assert "browsers" in result["data_schema"].schema
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"users": [], "dashboards": ["keuken"], "browsers": ["kitchen-123"]},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()

    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    msg = await client.receive_json()
    assert msg["result"]["dashboards"] == ["keuken"]
    assert msg["result"]["browsers"] == ["kitchen-123"]

    # Browser Mod gone: the screen list no longer hides everything.
    hass.config.components.remove("browser_mod")
    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    msg = await client.receive_json()
    assert msg["result"]["browsers"] == []


async def test_no_browser_field_without_browser_mod(hass: HomeAssistant) -> None:
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": []})
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "general"})
    assert "browsers" not in result["data_schema"].schema


async def test_part_switches(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    await hass.config.async_set_time_zone("Europe/Amsterdam")
    freezer.move_to("2026-12-18 10:00:00+01:00")
    hass.states.async_set("weather.home", "snowy", {"temperature": 1})
    hass.states.async_set("sensor.waste", "gft")
    entry = await _setup(
        hass,
        {
            "country": "nl",
            "users": [],
            "themes": ["christmas"],
            "weather": {"weather_entity": "weather.home"},
            "home": {"waste_entity": "sensor.waste"},
        },
    )
    from homeassistant.helpers import entity_registry as er

    def switch(key: str) -> str:
        return er.async_get(hass).async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_{key}")

    theme = "sensor.seasonal_effects_theme"
    assert hass.states.get(theme).attributes["snow"] is True
    assert hass.states.get(theme).attributes["waste"] == "gft"

    await hass.services.async_call(
        "select", "select_option", {"entity_id": "select.seasonal_effects_snow", "option": "off"}, blocking=True
    )
    for key in ("waste", "holidays"):
        await hass.services.async_call(
            "switch", "turn_off", {"entity_id": switch(key)}, blocking=True
        )
        assert hass.states.get(switch(key)).state == "off"
    state = hass.states.get(theme)
    assert state.attributes["snow"] is False
    assert state.attributes["waste"] is None
    assert state.state == "none"

    await hass.services.async_call(
        "switch", "turn_on", {"entity_id": switch("holidays")}, blocking=True
    )
    assert hass.states.get(theme).state == "christmas"


async def test_options_with_odd_device_identifiers(hass: HomeAssistant) -> None:
    """Some integrations register identifiers with more than two parts."""
    from homeassistant.helpers import device_registry as dr

    other = MockConfigEntry(domain="legacy")
    other.add_to_hass(hass)
    dr.async_get(hass).async_get_or_create(
        config_entry_id=other.entry_id, identifiers={("legacy", "a", "b")}, name="Old device"
    )
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": []})
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "general"})
    assert result["step_id"] == "general"


async def test_snow_mode(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Snow can be forced on in summer, and off in a snow storm."""
    await hass.config.async_set_time_zone("Europe/Amsterdam")
    freezer.move_to("2026-07-18 10:00:00+02:00")
    hass.states.async_set("weather.home", "sunny", {"temperature": 25})
    await _setup(hass, {"country": "nl", "users": [], "themes": [],
                        "weather": {"weather_entity": "weather.home"}})
    snow = "select.seasonal_effects_snow"
    theme = "sensor.seasonal_effects_theme"
    sensor = "binary_sensor.seasonal_effects_snow"
    assert hass.states.get(snow).state == "automatic"
    assert hass.states.get(theme).attributes["snow"] is False

    async def choose(option: str) -> None:
        await hass.services.async_call(
            "select", "select_option", {"entity_id": snow, "option": option}, blocking=True
        )
        await hass.async_block_till_done()

    await choose("on")
    assert hass.states.get(theme).attributes["snow"] is True
    assert hass.states.get(sensor).state == "on"

    await choose("automatic")
    assert hass.states.get(theme).attributes["snow"] is False

    # Winter with snow: automatic snows, off does not.
    freezer.move_to("2026-12-18 10:00:00+01:00")
    hass.states.async_set("weather.home", "snowy", {"temperature": 0})
    await hass.async_block_till_done()
    assert hass.states.get(theme).attributes["snow"] is True
    await choose("off")
    assert hass.states.get(theme).attributes["snow"] is False
    assert hass.states.get(sensor).state == "off"


async def test_old_snow_switch_removed(hass: HomeAssistant) -> None:
    from homeassistant.helpers import entity_registry as er

    entry = MockConfigEntry(domain=DOMAIN, title="Seasonal Effects",
                            options={"country": "nl", "users": [], "themes": []})
    entry.add_to_hass(hass)
    registry = er.async_get(hass)
    registry.async_get_or_create("switch", DOMAIN, f"{entry.entry_id}_snow", config_entry=entry)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert registry.async_get_entity_id("switch", DOMAIN, f"{entry.entry_id}_snow") is None


async def test_mail(hass: HomeAssistant) -> None:
    """Mail is expected when the entity is on, or counts more than zero; it has its own switch."""
    hass.states.async_set("sensor.letters", "0")
    await _setup(hass, {"country": "nl", "users": [], "themes": [],
                        "home": {"mail_entity": "sensor.letters"}})
    theme = "sensor.seasonal_effects_theme"
    assert hass.states.get(theme).attributes["mail"] is False

    hass.states.async_set("sensor.letters", "3")
    await hass.async_block_till_done()
    assert hass.states.get(theme).attributes["mail"] is True

    switch = "switch.seasonal_effects_mail_bike"
    assert hass.states.get(switch).state == "on"
    await hass.services.async_call("switch", "turn_off", {"entity_id": switch}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(theme).attributes["mail"] is False

    hass.states.async_set("sensor.letters", "unavailable")
    await hass.services.async_call("switch", "turn_on", {"entity_id": switch}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(theme).attributes["mail"] is False


async def test_styles(hass: HomeAssistant) -> None:
    """The chosen looks reach the frontend; without a choice the defaults are used."""
    await _setup(hass, {"country": "nl", "users": [], "themes": []})
    theme = "sensor.seasonal_effects_theme"
    assert hass.states.get(theme).attributes["styles"] == {"vacuum": "disc", "carnival": "dancers"}


async def test_styles_chosen(hass: HomeAssistant) -> None:
    await _setup(hass, {"country": "nl", "users": [], "themes": [], "carnival_style": "mixed",
                        "home": {"vacuum_style": "cat"}})
    theme = "sensor.seasonal_effects_theme"
    assert hass.states.get(theme).attributes["styles"] == {"vacuum": "cat", "carnival": "mixed"}


async def test_browser_options_only_lists_browser_mod_devices(hass: HomeAssistant) -> None:
    from homeassistant.helpers import device_registry as dr

    from custom_components.seasonal_effects.config_flow import _browser_options

    registry = dr.async_get(hass)
    browser_entry = MockConfigEntry(domain="browser_mod")
    browser_entry.add_to_hass(hass)
    registry.async_get_or_create(
        config_entry_id=browser_entry.entry_id,
        identifiers={("browser_mod", "kitchen-123")},
        name="Keukenscherm",
    )
    other_entry = MockConfigEntry(domain="other")
    other_entry.add_to_hass(hass)
    registry.async_get_or_create(
        config_entry_id=other_entry.entry_id,
        identifiers={("other", "lamp")},
        name="Lamp",
    )

    assert _browser_options(hass) == [{"value": "kitchen-123", "label": "Keukenscherm (kitchen-123)"}]


async def test_play_reaches_subscribed_screens(hass: HomeAssistant, hass_ws_client) -> None:
    """The play action goes to every screen that subscribed; other users get nothing."""
    await _setup(hass, {"country": "nl", "users": [], "themes": []})
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "seasonal_effects/subscribe"})
    msg = await client.receive_json()
    assert msg["success"]
    sub_id = msg["id"]

    await hass.services.async_call(
        DOMAIN, "play", {"effect": "pass_by", "passer_by": "package", "browsers": "wall-tablet"},
        blocking=True,
    )
    msg = await client.receive_json()
    assert msg["id"] == sub_id
    assert msg["event"] == {"effect": "pass_by", "passer_by": "package", "browsers": ["wall-tablet"]}

    from homeassistant.exceptions import ServiceValidationError

    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "play", {"effect": "pass_by"}, blocking=True)


async def test_play_skips_other_users(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, {"country": "nl", "users": ["somebody-else"], "themes": []})
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "seasonal_effects/subscribe"})
    assert (await client.receive_json())["success"]
    await hass.services.async_call(DOMAIN, "play", {"effect": "fireworks"}, blocking=True)
    # Nothing was sent: the next message is the answer to this ping.
    await client.send_json_auto_id({"type": "ping"})
    assert (await client.receive_json())["type"] == "pong"


async def test_config_has_clock_and_countdown(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, {"country": "nl", "users": [], "themes": [], "countdown": False})
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    result = (await client.receive_json())["result"]
    assert result["countdown"] is False
    assert result["time_zone"] == hass.config.time_zone
    assert result["now"].endswith("+00:00")


async def test_next_theme_sensor(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    await hass.config.async_set_time_zone("Europe/Amsterdam")
    freezer.move_to("2026-12-20 10:00:00+01:00")
    await _setup(hass, {"country": "nl", "users": []})
    state = hass.states.get("sensor.seasonal_effects_next_theme")
    assert state.state == "christmas"
    assert state.attributes["date"] == "2026-12-25"
    assert state.attributes["days"] == 5
    assert state.attributes["starts"].startswith("2026-12-06T00:00:00")


async def test_birthday_names(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Names and ages come from every birthday calendar; the next birthday gets a sensor."""
    from homeassistant.core import ServiceCall, SupportsResponse

    await hass.config.async_set_time_zone("Europe/Amsterdam")
    freezer.move_to("2027-04-15 09:00:00+02:00")
    events = {
        "calendar.family": [
            {"start": "2027-04-15", "summary": "Verjaardag van Jan (1987)"},
            {"start": "2027-04-15", "summary": "Pien jarig"},
            {"start": "2027-05-02", "summary": "Oma 80"},
        ],
        "calendar.mine": [{"start": "2027-06-01", "summary": "Gefeliciteerd met je verjaardag!"}],
    }

    async def get_events(call: ServiceCall):
        ids = call.data["entity_id"]
        return {e: {"events": events[e]} for e in ([ids] if isinstance(ids, str) else ids)}

    hass.services.async_register(
        "calendar", "get_events", get_events, supports_response=SupportsResponse.ONLY
    )
    await _setup(hass, {"country": "nl", "users": [],
                        "birthday": {"birthday_calendar": ["calendar.family", "calendar.mine"]}})
    await hass.async_block_till_done()

    theme = hass.states.get("sensor.seasonal_effects_theme")
    assert theme.state == "birthday"
    assert theme.attributes["birthdays"] == [{"name": "Jan", "age": 40}, {"name": "Pien", "age": None}]

    nxt = hass.states.get("sensor.seasonal_effects_next_birthday")
    assert nxt.state == "Jan & Pien"
    assert nxt.attributes["days"] == 0 and nxt.attributes["age"] is None
    assert [u["name"] for u in nxt.attributes["upcoming"]] == ["Jan", "Pien", "Oma"]
    assert nxt.attributes["upcoming"][2] == {"name": "Oma", "date": "2027-05-02", "days": 17, "age": 80}


async def test_birthday_old_single_calendar(hass: HomeAssistant) -> None:
    """A calendar from 0.3.0 and older (one id as text) still works, by its state if events fail."""
    hass.states.async_set("calendar.birthdays", "on", {"message": "Gefeliciteerd met je verjaardag!"})
    await _setup(hass, {"country": "nl", "users": [],
                        "birthday": {"birthday_calendar": "calendar.birthdays", "birthday_keyword": "gefeliciteerd"}})
    await hass.async_block_till_done()
    assert hass.states.get("sensor.seasonal_effects_theme").state == "birthday"


async def test_settings_from_the_card(hass: HomeAssistant, hass_ws_client) -> None:
    """The card reads the settings and an admin changes them over the websocket."""
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": ["christmas"]})
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    result = (await client.receive_json())["result"]
    assert result["admin"] is True
    assert result["settings"]["country"] == "nl"
    assert result["settings"]["themes"] == ["christmas"]
    assert result["settings"]["birthday_calendars"] == []

    await client.send_json_auto_id({"type": "seasonal_effects/set_options", "country": "be"})
    assert (await client.receive_json())["success"]
    await hass.async_block_till_done()
    assert entry.options["country"] == "be"
    assert "sinterklaas" in entry.options["themes"] and "kings_day" not in entry.options["themes"]

    await client.send_json_auto_id({
        "type": "seasonal_effects/set_options", "themes": ["christmas", "easter"], "countdown": False,
        "vacuum_style": "cat", "carnival_style": "head", "birthday_calendars": ["calendar.family"],
    })
    assert (await client.receive_json())["success"]
    await hass.async_block_till_done()
    assert entry.options["themes"] == ["christmas", "easter"]
    assert entry.options["countdown"] is False
    assert entry.options["home"]["vacuum_style"] == "cat"
    assert entry.options["carnival_style"] == "head"
    assert entry.options["birthday"]["birthday_calendar"] == ["calendar.family"]

    await client.send_json_auto_id({"type": "seasonal_effects/set_options", "birthday_calendars": ["light.x"]})
    assert not (await client.receive_json())["success"]


async def test_settings_need_admin(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": ["christmas"]})
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    assert (await client.receive_json())["result"]["admin"] is False
    await client.send_json_auto_id({"type": "seasonal_effects/set_options", "country": "de"})
    msg = await client.receive_json()
    assert not msg["success"] and msg["error"]["code"] == "unauthorized"
    assert entry.options["country"] == "nl"


async def test_migration_turns_on_flemish_day(hass: HomeAssistant) -> None:
    """A Belgian setup from before 1.2 gets the new theme; others keep their list."""
    be = MockConfigEntry(domain=DOMAIN, version=1, minor_version=1, data={},
                         options={"country": "be", "users": [], "themes": ["christmas"]})
    be.add_to_hass(hass)
    assert await hass.config_entries.async_setup(be.entry_id)
    await hass.async_block_till_done()
    assert be.minor_version == 2
    assert be.options["themes"] == ["christmas", "flemish_day"]


async def test_schedule_options(hass: HomeAssistant) -> None:
    """Times and frequency per passer-by: defaults first, then what was chosen."""
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": ["christmas"]})
    theme = "sensor.seasonal_effects_theme"
    schedule = hass.states.get(theme).attributes["schedule"]
    assert schedule["waste"] == {"from": "06:30", "to": "12:00", "per_hour": 2}
    assert schedule["holiday"] == {"per_hour": 0}

    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"next_step_id": "schedule"})
    assert result["step_id"] == "schedule"
    # The time field gives seconds too, and the number field a float.
    times = {"from": "07:15:00", "to": "20:00:00", "per_hour": 4.0}
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"waste": times, "waste_tomorrow": times, "package": times, "mail": times, "vacuum": times, "ice_cream": times,
         "holiday": {"per_hour": 6}},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["themes"] == ["christmas"]
    schedule = hass.states.get(theme).attributes["schedule"]
    assert schedule["waste"] == {"from": "07:15", "to": "20:00", "per_hour": 4}
    assert schedule["holiday"] == {"per_hour": 6}


async def test_schedule_from_card(hass: HomeAssistant, hass_ws_client) -> None:
    """The card sends only what changes; wrong values are refused."""
    entry = await _setup(hass, {"country": "nl", "users": [], "themes": []})
    client = await hass_ws_client(hass)

    async def send(schedule: dict) -> bool:
        await client.send_json_auto_id({"type": "seasonal_effects/set_options", "schedule": schedule})
        ok = (await client.receive_json())["success"]
        await hass.async_block_till_done()
        return ok

    assert await send({"waste": {"to": "18:00"}})
    assert await send({"waste": {"per_hour": 5}})
    assert await send({"holiday": {"per_hour": 0}})
    for wrong in ({"waste": {"to": "25:00"}}, {"waste": {"per_hour": 0}}, {"waste": {"per_hour": 31}},
                  {"bedtime": {"per_hour": 2}}, {"holiday": {"from": "08:00"}}):
        assert not await send(wrong)
    assert entry.options["schedule"]["waste"] == {"to": "18:00", "per_hour": 5}

    await client.send_json_auto_id({"type": "seasonal_effects/config"})
    settings = (await client.receive_json())["result"]["settings"]
    assert settings["schedule"]["waste"] == {"from": "06:30", "to": "18:00", "per_hour": 5}
    assert settings["schedule"]["mail"] == {"from": "08:00", "to": "18:00", "per_hour": 1}


async def test_waste_tomorrow(hass: HomeAssistant) -> None:
    """Tomorrow's waste has its own sensor and switch, next to today's."""
    hass.states.async_set("sensor.today", "geen")
    hass.states.async_set("sensor.tomorrow", "PMD, papier")
    await _setup(hass, {"country": "nl", "users": [], "themes": [],
                        "home": {"waste_entity": "sensor.today", "waste_tomorrow_entity": "sensor.tomorrow"}})
    theme = "sensor.seasonal_effects_theme"
    attributes = hass.states.get(theme).attributes
    assert attributes["waste"] is None
    assert attributes["waste_tomorrow"] == "pmd"
    assert attributes["schedule"]["waste_tomorrow"] == {"from": "17:00", "to": "22:00", "per_hour": 2}

    hass.states.async_set("sensor.today", "gft")
    switch = "switch.seasonal_effects_waste_truck_tomorrow"
    await hass.services.async_call("switch", "turn_off", {"entity_id": switch}, blocking=True)
    await hass.async_block_till_done()
    attributes = hass.states.get(theme).attributes
    assert attributes["waste"] == "gft"
    assert attributes["waste_tomorrow"] is None

    await hass.services.async_call("switch", "turn_on", {"entity_id": switch}, blocking=True)
    hass.states.async_set("sensor.tomorrow", "geen")
    await hass.async_block_till_done()
    assert hass.states.get(theme).attributes["waste_tomorrow"] is None
