---
description: 'Local tools for addresses, files and time. Nothing you type is sent to Homora or saved.'
---

# Tools

**Tools** is a signed-in page of small utilities. Open it from the left rail on a wide screen, or from **More** on a phone. The address is `/tools`. Each tool has its own address, such as `/tools/cidr`.

![The tools catalog](../screenshots/tools/catalog.png)

The catalog can be searched and filtered by **Network**, **Storage**, **Time and schedules**, **Text and configuration** and **Sharing**. A star keeps a tool under **Favorites** for this browser and this account. Favorites are only the tool names, not what you typed. If the browser refuses storage, the stars last until you leave the page.

The command palette lists every tool by its name and a few aliases. Choosing one opens that tool.

## What stays on this computer

Every calculation runs in the browser. Homora does not receive the text, the selected file, the file name or the result. Nothing is written to the account, the address bar, or the server log. Examples are not real secrets.

A tool asks before throwing away an edit, unless you copied the result or started a download. Starting a download is not proof the file was saved. Cancelling the question leaves the work in place. Signing out or the session ending clears it. The next visit starts from the example again.

**Open a file** reads only the file you pick, and only after a size check. A file that is too large, not UTF-8, or cancelled leaves the current text alone. **Copy result** uses the browser clipboard. If the browser refuses, the result stays on the page.

Pasting untrusted text cannot run it. Results are shown as text. Compose and the QR code add a picture, and the same facts are written beside it.

## Network

**CIDR calculator** (`/tools/cidr`) takes an IPv4 or IPv6 network, with or without host bits, and an optional address to test. It shows the network, the first and last address, and the exact count. It never lists every address. An IPv4 prefix of 31 or 32 has no broadcast address. The last address of an IPv6 network is not a broadcast address. The input is at most 200 characters. Leading zeros are rejected. The example is `192.0.2.64/26`.

## Storage

**Storage converter** (`/tools/storage`) converts a quantity between bytes and decimal units (kB through PB) or binary units (KiB through PiB). The exact byte count is shown with `=`. A rounded figure is marked `≈`. A fractional byte is called out. Use a dot or a comma the way the chosen language writes a decimal; a thousands separator that could be either is rejected. At most 40 digits, and the result must stay under 10³⁰ bytes. The example is `4 TB`, which is `4000000000000` bytes.

## Time and schedules

**Cron explainer** (`/tools/cron`) reads the same five-field schedule Homora uses for heartbeats. It shows the next five times in the chosen time zone, with the UTC offset and the UTC instant. It does not save or run a job. `@daily`, names of months, and a seconds field are rejected. If both the day-of-month and the weekday are restricted, a time matches when either one matches. The search stops after 366 days. The expression is at most 200 characters. The reference time must include `Z` or a numeric offset.

**Timestamp converter** (`/tools/timestamp`) converts Unix seconds or milliseconds to UTC, the browser’s zone, and a chosen zone, and converts a wall-clock time back. The unit is always the one you pick. Around a clock change it asks which offset you mean and does not invent an instant. Dates must stay inside ±8 640 000 000 000 000 milliseconds. The example is 15:00 on 15 June 2024 in `America/Sao_Paulo`.

## Text and configuration

**JSON formatter** (`/tools/json`) indents with two spaces or compacts. It keeps number text, string escapes and repeated keys, and reports the second key. It does not evaluate the document. Up to 1 000 000 characters, 64 nested levels and 100 000 values. Copy or download `formatted.json`. The original stays on the left. The example keeps the digits `9007199254740993` and a repeated key.

**YAML formatter** (`/tools/yaml`) reprints YAML 1.2 with the same limits, plus at most 100 documents and 10 aliases. Comments, quotes, anchors and block text stay. Aliases are not expanded, merge keys are not applied, and custom tags are not executed. There is no conversion to JSON. Copy or download `formatted.yaml`.

**Regular expression tester** (`/tools/regex`) runs a JavaScript pattern in a short-lived worker, not on the page thread. Flags are `d`, `g`, `i`, `m`, `s`, `u`, `v` and `y`, each at most once. `u` and `v` cannot be combined. Without `g`, only the first match is used. Replacement follows JavaScript (`$&`, `$1`, `$<name>`) and is never run as code. The pattern is at most 2 000 characters, the sample 100 000, the replacement 10 000, and the result keeps at most 1 000 matches. A search longer than 200 milliseconds is stopped. The example finds the port numbers in `port 8080 and port 443`.

**Compose viewer** (`/tools/compose`) reads one Compose file and draws the service names, dependencies, networks and volumes. The same names are in a list you can use from the keyboard. Select a service to dim the rest, then zoom or reset the view. Short and long `depends_on` and volume forms are both read. A name that is not declared is listed as unresolved. Cycles are listed. `include` is not opened, `${VAR}` is not expanded, and bind paths, environment values, commands and secrets are left out of the diagram, the summary and the download. It does not talk to Docker and it does not start anything. At most 80 services, 80 networks and 80 volumes. Copy or download `relationships.txt`. The example is `web` depending on `db`, both on the `front` network and the `pages` volume.

## Sharing

**QR code** (`/tools/qr`) encodes one `http` or `https` address. Type it, or pick a service you already added and use that service’s saved address. The exact address is shown before you choose **Generate code**. `javascript:`, other schemes, a username or password, and query or fragment names such as `token`, `secret`, `password`, `api_key`, `access_token`, `auth`, `jwt`, `signature`, `sig`, `session` and `credential` are refused. The address is at most 2 000 characters. Anyone who has the picture can read the address. Homora does not open, probe or shorten it. The modules are dark on a white margin in both themes. Download `qr.svg` or `qr.png`. Editing the address removes the previous picture. The example is `https://files.example/library`.

## What these tools do not do

They do not discover hosts, schedule jobs, deploy a Compose file, convert JSON to YAML, or store snippets. They work with no agent, integration or Proxmox connection. A public visitor and the sign-in page do not show them.
