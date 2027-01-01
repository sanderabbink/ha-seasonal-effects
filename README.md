# Seasonal Effects for Home Assistant

![Seasonal Effects: a Home Assistant dashboard with snow, a Christmas tree and the waste truck passing by, and the same dashboard on a phone with King's Day confetti](https://raw.githubusercontent.com/sanderabbink/ha-seasonal-effects/main/docs/hero.jpg)

[![Add to Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=sanderabbink&repository=ha-seasonal-effects&category=integration)
[![Set up the integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=seasonal_effects)
[![Latest version](https://img.shields.io/github/v/release/sanderabbink/ha-seasonal-effects?include_prereleases&label=version)](https://github.com/sanderabbink/ha-seasonal-effects/releases)
[![Try it](https://img.shields.io/badge/try-the%20playground-03a9f4?logo=homeassistant&logoColor=white)](https://sanderabbink.github.io/ha-seasonal-effects/)

🧪 **Try it without installing:** the [playground](https://sanderabbink.github.io/ha-seasonal-effects/) runs the real effects and settings card on a pretend dashboard, in a browser window and on a phone. Pick a holiday, change the weather or call a passer-by.

Holiday and weather animations on top of your Home Assistant dashboards. Made for a wall or kitchen tablet, but it works on every screen.

- **Holidays**: Christmas (Santa flying by, a tree whose lights follow your real tree), New Year's Eve (fireworks, a countdown from ten and a show at midnight), Easter (a hopping bunny that leaves eggs), Valentine's Day, Halloween, birthdays (banners, confetti and balloons with the names). Pick your country's holiday calendar for St. Nicholas, carnival, Mother's Day, Father's Day and St. Martin's Day on the right days, in the Netherlands King's Day and Liberation Day as well, and in Belgium the Flemish Community Day.
- **Weather**: snow in autumn and winter when it snows or is cold (not while it rains), rain, thunder with lightning flashes, and leaves blowing by on a windy autumn day.
- **Around the house** (all optional): the waste truck in the colour of today's waste (and, if you like, of tomorrow's the evening before), a delivery van that drops a parcel when a package is expected, a postman on a bike dropping a letter when mail is expected, a little robot while your robot vacuum cleans, an ice-cream cart on warm afternoons, and a moon going down at bedtime.

Only one thing passes by at a time, nothing moves while the screen is off, and with *reduce motion* on in your operating system the animations stay away.

## Installation

### Marketplace (HACS)

1. Open the Marketplace in Home Assistant and search for **Seasonal Effects**.
2. Download it and restart Home Assistant.
3. Go to **Settings → Devices & services → Add integration → Seasonal Effects**.
4. Refresh the browser (or the app) on the screens that should show the effects.

### Manually

Download `seasonal_effects.zip` from a [release](https://github.com/sanderabbink/ha-seasonal-effects/releases), unpack it into `custom_components/seasonal_effects` in your Home Assistant configuration folder and restart.

## Configuration

When you add the integration you choose:

| Option | |
|---|---|
| Holiday calendar | *Netherlands*, *Belgium*, *Germany*, or *Other* for the holidays most countries share. See below what differs. |
| Users | Who sees the effects. Empty means everybody. Handy: create a separate user for your wall tablet and pick only that one. |

Users, dashboards and screens work together: a screen shows the effects only when all three that you filled in allow it.

Under **Configure** a menu takes you to one part at a time: *General* (users, dashboards, screens), *Holidays* (calendar, themes, countdown, carnival float), *Birthdays*, *Weather*, *Around the house* and *Times and frequency*. Most of the holiday and birthday settings can also be changed right in the [settings card](#settings-card). You can set:

- **Dashboards**: only show the effects on these dashboards, for example only on `/kitchen`. Empty means every page, settings included.
- **Screens**: with [Browser Mod](https://github.com/thomasloven/hass-browser_mod) installed, pick the registered browsers that show the effects. This is the way to tell screens apart that share one user. Empty means every screen. Register a screen first in Browser Mod's panel (*Register* on that screen); rename its device in Home Assistant to give it a clear name.
- **Themes**: which holidays get an animation.
- **New Year's countdown**: the last ten seconds before midnight count down on screen, then *Happy New Year*. It runs on Home Assistant's clock, so every screen hits zero at the same moment, even a tablet whose own clock is a little off.
- **Weather**: a weather entity, and optionally an outside temperature sensor; the temperature limits for snow (default: snow below 4 °C, gone above 6 °C, unchanged in between, and no snow while it rains or thunders); the wind speed from which leaves blow by.
- **Looks**: the robot vacuum (round with a dust trail, with a little face, or with a cat on top) and the carnival float (big nodding head, dancers and confetti, or a small float with a brass band) each come in three looks. Pick one, or *Changing* for a different one each time.
- **Home**: a sensor with today's waste type, optionally one with tomorrow's, a package sensor, a mail sensor (on, or a count above zero), robot vacuums, the temperature for the ice-cream cart, a bedtime switch and your Christmas tree light.
- **Times and frequency**: between which times each passer-by comes, and about how often per hour. See [below](#times-and-frequency).
- **Birthday**: one or more calendars (for example the birthdays of your contacts, or a family calendar) and optionally a keyword the event has to contain. The name comes from the event title: *Verjaardag van Jan*, *Jan's birthday*, *Geburtstag von Jan*, *Jan jarig* and *Jan (1986)* all give *Jan*, and a birth year or an age gives the age. On the day a bunch of balloons floats in the bottom-right corner, one balloon per birthday person with their name on it, and a card that says *Jan wordt 40!* (or *Gefeliciteerd!* when more people share the day).

### Holiday calendars

The integration speaks English, Dutch and German; the screens and the settings card follow your Home Assistant language.


| | Netherlands | Belgium | Germany | Other |
|---|---|---|---|---|
| St. Nicholas | 15 Nov – 5 Dec | 15 Nov – 6 Dec | 6 Dec: Nikolaus walks by with his donkey and fills a boot | – |
| Christmas | 6 – 26 Dec | 7 – 26 Dec | 1 – 26 Dec | 1 – 26 Dec |
| Carnival | Sunday – Tuesday | Sunday – Tuesday | Weiberfastnacht – Tuesday | – |
| Mother's Day | 2nd Sunday of May | 2nd Sunday of May | 2nd Sunday of May | – |
| Father's Day | 3rd Sunday of June | 2nd Sunday of June | Ascension Day (Vatertag) | – |
| St. Martin's Day | 11 Nov, 16:00 – 21:00 | 11 Nov, 16:00 – 21:00 | 11 Nov, 16:00 – 21:00 | – |
| King's Day, Liberation Day | yes | – | – | – |
| Flemish Community Day | – | 11 July: the Flemish lion flag | – | – |

New Year's Eve (from 18:00 until 01:00), Easter (Sunday and Monday), Valentine's Day, Halloween and birthdays are in every calendar. Missing your country? Open an issue with its dates.

### Waste types

The waste sensor's state is today's waste type, such as `gft`, `papier`, `pmd`, `restafval`, `paper`, `plastic`, `organic`, `glass` or `general`, and German ones like `bio`, `altpapier`, `gelbe tonne`, `gelber sack` or `restmüll`; `none`, `geen` or empty when nothing is collected. If there are more, separate them with commas: the first one is used. Unknown types get a grey truck with their name on it. The [Afvalwijzer](https://github.com/xirixiz/homeassistant-afvalwijzer) integration's *today* sensor works as it is.

With a second sensor for **tomorrow's** waste (Afvalwijzer's *tomorrow*) the truck also comes by the evening before, as a reminder to put the bin out. It then has a sign *TOMORROW* on its roof, and its own times and switch.

### Times and frequency

| | Between | Times per hour |
|---|---|---|
| Waste truck | 06:30 – 12:00 | 2 |
| Waste truck for tomorrow | 17:00 – 22:00 | 2 |
| Delivery van | 08:00 – 21:00 | 1 |
| Mail bike | 08:00 – 18:00 | 1 |
| Ice-cream cart | 11:00 – 20:00 | 2 |
| Robot vacuum, while it cleans | all day | 25 |
| Holiday figures, such as Santa | all day | automatic, different per holiday |

These are the defaults; change them in the settings card or under **Configure** → *Times and frequency*. Something only passes by when there is a reason to (waste today, a package expected, ...). The first one comes within about a minute and a half after you open the dashboard or after the start time, and the rest are spread over the hour with some chance in it. The same time twice means all day, and an end before the start runs past midnight. The ▶ buttons and the `play` action ignore the times.

## Settings card

Add the card to any dashboard to turn things on and off in one place:

```yaml
type: custom:seasonal-effects-integration-card
```

It is also in the card picker as *Seasonal Effects*. (Up to 0.3.2 the type was `custom:seasonal-effects-card`, a name another plugin uses too. Change the type of a card you added before; its options stay the same.) It shows today's theme, season and weather, the master switch, a theme choice (automatic or a fixed theme for all screens) and a snow choice (automatic by the weather, always on, or off) and a switch for each other part: holiday theme, rain and thunder, autumn leaves, and each passer-by.

The card also changes the settings, without going to *Configure*: the holiday calendar, the countdown, which themes are on (tap a theme to turn it on or off), the look of the carnival float and the robot vacuum, [when and how often](#times-and-frequency) things pass by, and the birthday calendars (add one from the list, remove one with ×). Under the calendars it lists the coming birthdays: *Jan · wordt 40 — 15 apr · over 3 dagen*. At the bottom, *Try it out* plays things on the screen you are looking at, and nowhere else: the effects (fireworks, confetti, countdown, snow shower, Santa) once, and any theme or the weather (rain, thunder, leaves) for half a minute, whatever day it is and also when the effects are turned off. *Stop* ends it at once.

Only administrators can change settings, as in Home Assistant itself; for other users, such as a wall tablet's own user, the card shows them without letting them be changed. Only parts with the entities they need are listed. The ▶ button next to a passer-by shows it once on the screen you are looking at. All options can be set in the card's visual editor:

| Option | Default | |
|---|---|---|
| `title` | Seasonal Effects | Card title. |
| `show_status` | `true` | The line with today's theme, season and weather. |
| `show_theme` | `true` | The theme choice. |
| `show_try` | `true` | The ▶ buttons next to the passers-by. |
| `groups` | all | Which groups to show: `holidays`, `birthdays`, `weather`, `passers_by`, `try`. |

## Entities

| Entity | |
|---|---|
| `sensor.seasonal_effects_theme` | Today's theme. Its attributes are what the screens draw (season, snow, weather, waste, ...). |
| `select.seasonal_effects_theme_mode` | *Automatic*, or force a theme. Nice for trying them all out. |
| `select.seasonal_effects_snow` | Snow: *automatic* (by the weather and temperature), *always on*, or *off*. |
| `binary_sensor.seasonal_effects_snow` | On when it snows on the screens. Use it in your own automations too. |
| `sensor.seasonal_effects_next_theme` | The next holiday, with `starts` (when its theme begins), `date` (the day itself) and `days` (days until then). For a countdown card: *6 nights until Christmas*. Birthdays are left out. |
| `sensor.seasonal_effects_next_birthday` | Only with a birthday calendar: who is next (today counts), with `date`, `days`, `age` and `upcoming`, the next ten birthdays, for a list of the whole family on a card. |
| `switch.seasonal_effects_effects` | Turns all effects off and on, for example during a film. |
| `switch.seasonal_effects_*` | One switch per part: holiday theme, rain and thunder, autumn leaves, waste truck, waste truck for tomorrow, delivery van, mail bike, robot vacuum, ice-cream cart, bedtime moon. |

## Play an effect from an automation

The action `seasonal_effects.play` shows an effect once, on every screen that shows the effects (the users, dashboards and screens you picked still apply, and the main switch must be on):

```yaml
action: seasonal_effects.play
data:
  effect: pass_by      # fireworks, confetti, santa, snow_burst, countdown, pass_by
  passer_by: package   # with pass_by: waste, waste_tomorrow, package, mail, vacuum, ice_cream, bedtime, carnival
  browsers:            # optional: only these Browser Mod screens
    - kitchen-tablet
```

For example: the delivery van when your doorbell camera sees a courier, fireworks when the solar panels pass a record, or confetti when the front door opens on someone's birthday. Screens that are off or set to reduce motion skip it.

## Trying it out

Pick a theme with the *Theme mode* select, or open the browser console on a screen and type:

```js
seasonalEffectsIntegration.theme('easter')          // christmas, sinterklaas, kings_day, carnival, new_year, ...
seasonalEffectsIntegration.passBy('Afval', 'paper') // 'Pakket', 'Post', 'Stofzuiger', 'IJsco', 'Bedtijd'
seasonalEffectsIntegration.weather('thunder')       // 'rain', 'leaves', null
seasonalEffectsIntegration.confetti()
seasonalEffectsIntegration.play('countdown')       // the play action, on this screen only
```

## How it works

The integration works out the theme, snow and weather in Home Assistant and puts the result in the theme sensor. It also loads one JavaScript file on every Home Assistant page; that file asks Home Assistant whether the logged-in user should see effects, follows the theme sensor, and draws on top of the page. It does not touch your dashboards, and it never blocks taps or clicks.

## Licence

MIT
