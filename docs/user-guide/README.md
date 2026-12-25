---
description: 'Task-by-task guides for using, running and securing Homora.'
---

# Homora user guide

Everything you can do with Homora, explained task by task. The project [README](../../README.md) is the
showcase; this guide is the manual.

> Homora is in early development. Where a feature is experimental or unvalidated, the guide says so. The screenshots
> use a demo installation with synthetic data ([how they are made](../screenshots/README.md)).

Some features carry a maturity badge in the interface. **Beta** marks features available for everyday use with limited
validation. **Experimental** flags flows that still need validation in real environments. In the integration picker,
these badges appear beside the integration name, alongside the connection status shown on the card.

## Start here

| If you want to...                            | Read                                  |
| -------------------------------------------- | ------------------------------------- |
| Install Homora and add your first card       | [Getting started](getting-started.md) |
| Try Homora locally in a browser simulation   | [Playground](playground.md)           |
| Find a step-by-step recipe for a common goal | [Use cases](use-cases.md)             |
| Understand a word used in the app            | The [glossary](../../GLOSSARY.md)     |

## Using Homora

| Guide                                                                        | Topics                                                                                              |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [The dashboard](dashboard.md)                                                | Navigation, Summary, Maintenance, pages, layouts, search, shortcuts, organize, details              |
| [Tools](tools.md)                                                            | Local calculators and formatters. Nothing you type is sent or saved.                                |
| [Services and monitoring](services-and-monitoring.md)                        | Service form, seven check types, thresholds, incidents, uptime, maintenance, hosts and dependencies |
| [Notifications and the public status page](notifications-and-status-page.md) | Telegram, ntfy, Discord, webhooks, and the optional read-only status page                           |
| [Integrations and widgets](integrations-and-widgets.md)                      | Connections, supported integrations, card widgets, page widgets, top bar                            |
| [Knowledge and runbooks](knowledge.md)                                       | Recorded solutions, similar incidents, runbooks, checklists and insights                            |
| [Physical inventory](inventory.md)                                           | Equipment and parts, racks, address plan, energy, diagrams, labels and CSV import                   |
| [Widget gallery](widget-gallery.md)                                          | Every integration and widget with a preview, and a five-minute guide to adding the first            |
| [Docker discovery](docker-discovery.md)                                      | Container labels, remote agents, restricted Docker proxy, troubleshooting                           |
| [AI agents and MCP](agents-and-mcp.md)                                       | Agent tokens, scopes, proposals, review, stdio and HTTP setup                                       |
| [Appearance and personalization](appearance.md)                              | Theme, language, accent, backgrounds, custom CSS, safe mode, pages                                  |
| [TV Mode](tv-mode.md)                                                        | Wall displays: rotation, profiles, incidents, privacy, schedule                                     |
| [Phone and watch apps](phone-and-watch.md)                                   | Read-only Android and Wear OS apps, widgets, tile and complication                                  |

## Running Homora

| Guide                                                | Topics                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| [Deployment and upgrades](deployment.md)             | Docker Compose, HTTPS reverse proxy, tested scenarios, upgrading           |
| [Import, export and backup](import-export-backup.md) | Configuration import, YAML and JSON export, backup and restore             |
| [Accounts and security](accounts-and-security.md)    | Sessions, two-step verification, passkeys, password reset, secret rotation |

## Reference

These documents describe how Homora is built and why. They are written for contributors, but useful to anyone
who wants the details.

- [Product vision](../product.md) · [Architecture and security](../architecture.md) · [Engineering standards](../standards.md)
- [Integration reference](../integrations.md) · [Writing an integration adapter](../adapters.md)
- [Agent capability inventory](../agent-capabilities.md) · [Agent walkthrough](../agent-demo.md)
- [Decision records](../decisions) · [Strategy](../strategy.md) · [Evolution plan](../evolution.md)

## Conventions

- **Bold** is a label you can click, such as **Settings → Channels and defaults**. `Code` is something you type or a file name.
- Shortcuts use `Ctrl`; on macOS use `⌘`.
- Run `bun run …` commands in a source checkout. For Docker Compose installations, use the `docker compose exec backend …` examples in each guide.
  For images published before the Bun migration, use `node` in place of `bun` inside the container.
