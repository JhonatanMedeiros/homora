# TV Mode

TV Mode shows your dashboard full screen on a wall tablet, a monitor or a television browser. It
rotates through screens, announces incidents and keeps running unattended. It works without an
integration, Proxmox or an agent.

> **Use trusted devices only.** TV Mode uses your signed-in session. Anyone who controls the browser
> can leave the presentation and reach the administration screens. What TV Mode hides is not an
> account permission. Do not use it on a device visitors can operate, and see
> [Accounts and security](accounts-and-security.md).

![Choosing what to present](../screenshots/tv-picker.png)

## Quick start

1. Sign in on the display and open **TV Mode** from the account menu, the command palette,
   **Settings → TV Mode** or the address `/tv`.
2. Choose a preset. It starts right away.
3. Press `F` for full screen.

To show one Home page for a while, open the page's menu and choose **Present on TV**. That
presentation is not saved and a scheduled profile change does not replace it.

A page shown on TV wears its own [look](appearance.md#appearance-per-page); the other screens, incidents and the
rest screen use the installation's. Night dimming is applied on top.

## Presets

| Preset     | Screens (seconds)                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------- |
| Operations | Overview 30, Services 30, Infrastructure 20, Monitoring 20, Map 30, Maintenance 15              |
| Ambient    | A fixed clock, date and health summary, with your calendar and weather widgets if you have them |
| Overview   | Overview 30, Services 30, Active incidents 15 (only when there are any), Maintenance 15         |
| Custom     | You choose                                                                                      |

A screen with nothing to show, such as Infrastructure without linked hosts, is skipped.

![A presentation with the incident banner](../screenshots/tv-services.png)

## Profiles

A preset is a draft: changes apply to the current presentation only. **Save as profile** keeps it.
Changes to a saved profile are kept as you make them. From a profile's menu you can rename,
duplicate, export, reset, delete or mark it as preferred; the preferred profile is listed first and
nothing starts by itself.

Profiles and the schedule live **in this browser**, separately for each Homora installation and
account, up to 20 profiles. They are not synchronized and are not part of the Homora backup or
configuration export. Clearing the browser's data removes them.

**Export** writes a JSON file with profiles; **Import** previews it and writes nothing until you
confirm. The file holds settings and the names of pages, groups and services, not their data, but
treat those names as private. The schedule is not exported. When importing into another
installation, match each reference with what exists there; unmatched ones show nothing. Technical
mode is kept only if you ask for it during the import.

## Screens and timing

Open the settings with `S` or the control bar.

- Each screen lasts 5 seconds to 30 minutes. Reorder, duplicate, switch off, preview or remove
  entries, and add Home pages as screens.
- A screen that is too long is split into pages (default), scrolled automatically, or shrunk while
  it stays readable.
- Transitions are fade, instant or slide. Reduced motion removes them.

## Controls

The control bar appears when you move, touch or press a key, and hides after 5 seconds.

| Key     | Action                                                |
| ------- | ----------------------------------------------------- |
| `←` `→` | Previous or next screen                               |
| `Space` | Pause or resume                                       |
| `1`–`9` | Go to a screen                                        |
| `F`     | Full screen                                           |
| `S`     | Settings                                              |
| `?`     | Help                                                  |
| `Esc`   | Close a dialog, leave full screen, then leave TV Mode |

Remotes that act as a keyboard use the same keys. Touch screens use the control bar; there is no
swipe gesture.

## Incidents

By default, services that go down and incidents reported by hand appear in a discreet **banner**
while the rotation continues. There is no sound, no technical error and no QR code.

In the **Incidents** tab you can instead switch incidents off, interrupt for 30 seconds, interrupt
until recovery, or interrupt briefly and keep the banner. You can also limit them to favorites,
selected services or groups; include slow services; require a minimum duration; restrict them to
hours of the day; and include services under maintenance. A recovery is announced only after fresh
figures confirm it. Sending an interruption back to the rotation acknowledges nothing in Homora.

**Sounds** are off by default. When on, you can set the volume, test it, include recoveries and set
a pause between sounds. Browsers often block sound until someone interacts with the page; TV Mode
then shows **Allow sound**. Problems already open when a presentation starts make no sound.

A **QR code** to the service page is optional. Because it puts an address on screen, it appears only
in Technical mode with addresses selected. The phone has to sign in.

## Privacy

![The privacy tab](../screenshots/tv-privacy.png)

| Mode             | Shows                                                               |
| ---------------- | ------------------------------------------------------------------- |
| Shared (default) | Names and indicators; no addresses, errors, notes or internal names |
| Technical        | Also the details you select one by one                              |
| Discreet         | Totals only, unless you ask for names                               |

You can show only some pages, leave out groups and services, and give services another name on
screen. Page widgets that could reveal something (notes, feeds, public IP, quick links, containers,
integrations and anything Homora does not know) are hidden until Technical mode allows them.
Agent proposals, capacity and connectivity
reference widgets are never presented.

These filters change what is drawn. The browser still holds an administrator session that can read
everything. The settings screen lists real names, so set it up away from visitors.

## Schedule

**Schedule**, on the profile picker, changes the profile, dims the screen, silences sounds or shows
a **visual rest** clock at chosen days and times. The four work independently. A span that ends
before it starts crosses midnight, times follow the display's clock, and where two rules of one kind
overlap the first one wins. Schedules apply only after someone has started a presentation; they
never open one. The next change is shown on screen.

## Running unattended

- The figures are read every 30 seconds. If they get older than 90 seconds, or Homora cannot be
  reached, the screen says so with the time of the last update and retries with growing pauses.
- After sleep or a lost network the display reads again at once.
- When the session expires, the dashboard is removed and the sign-in screen appears. After signing
  in, TV Mode asks which profile to present.

**Keep the screen on** uses the browser's wake lock. It needs HTTPS or `localhost` and a browser that
supports it; TV Mode says when it cannot. It does not control power settings, brightness or the
television. Set the device not to sleep.

**Shift the picture slightly** and dimming may reduce image retention, but nothing guarantees that a
panel will not burn in. For OLED screens, also use visual rest and the panel's own protections.

### Start with the device

Homora does not start the browser. Use the device's kiosk or start-up options to open
`https://<your-homora>/tv` and, after signing in, choose the profile. A profile is started by a
person each time, so a restarted device waits on the picker.

## Browser limits and recovery

- Use a current Chromium, Firefox or Safari. Television browsers vary; full screen, wake lock and
  sound may be missing. TV Mode keeps working without them.
- There is no paired read-only display, remote control from another device or native TV app.
- **Blank or old screen:** check the device's network, then reload the page.
- **Profiles are gone:** the browser data was cleared or another account signed in. Import an
  exported file.
- **"Saved by a newer Homora":** the profiles came from a newer version. They are left untouched;
  update Homora to use them.
- **Unreadable profiles:** TV Mode keeps a copy in the browser's storage and starts empty.
