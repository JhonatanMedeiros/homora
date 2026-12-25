# Changelog

## [0.15.0](https://github.com/JhonatanMedeiros/homora/compare/v0.14.0...v0.15.0) (2026-12-25)


### 🚀 New features

* **capacity:** give capacity its own page and explain invalid alert rules ([#668](https://github.com/JhonatanMedeiros/homora/issues/668)) ([6b842c7](https://github.com/JhonatanMedeiros/homora/commit/6b842c737fa98128ce3ffbce9ace98fdfea71f91))
* **palette:** act on services, search everything and reach every screen ([#672](https://github.com/JhonatanMedeiros/homora/issues/672)) ([0f8fc21](https://github.com/JhonatanMedeiros/homora/commit/0f8fc21185156d49bf60bdccbbda889a7ceaedbf))
* **palette:** open the chosen record and report a failed search ([#674](https://github.com/JhonatanMedeiros/homora/issues/674)) ([174528b](https://github.com/JhonatanMedeiros/homora/commit/174528b7b2e86dd62c2fc2037f93afe28362a424))
* **settings:** move browser preferences onto the account ([#670](https://github.com/JhonatanMedeiros/homora/issues/670)) ([2c5842f](https://github.com/JhonatanMedeiros/homora/commit/2c5842f45fc2e34c354ef5101e82284c5c5a1b7b))
* show feature maturity badges ([#677](https://github.com/JhonatanMedeiros/homora/issues/677)) ([0d47859](https://github.com/JhonatanMedeiros/homora/commit/0d47859a3a5607439b2d2d876a3d7944c53718b0))


### 🩹 Bug fixes

* **settings:** simplify account and settings navigation ([#671](https://github.com/JhonatanMedeiros/homora/issues/671)) ([92e47dc](https://github.com/JhonatanMedeiros/homora/commit/92e47dcce2dd94fd527458f192c04dcfc2e985be))
* start the dev servers on a checkout with no built packages ([#669](https://github.com/JhonatanMedeiros/homora/issues/669)) ([af5ecc3](https://github.com/JhonatanMedeiros/homora/commit/af5ecc345d3b78037e8b82ad4d5bd109fec47caf))
* **theme:** explain temporary scheduled theme switches ([#676](https://github.com/JhonatanMedeiros/homora/issues/676)) ([5162014](https://github.com/JhonatanMedeiros/homora/commit/5162014e0d4940a1297a4769e788f2f524a6512c))


### 📝 Documentation

* update the release process to match the workflows ([#673](https://github.com/JhonatanMedeiros/homora/issues/673)) ([160c2e1](https://github.com/JhonatanMedeiros/homora/commit/160c2e13b7f14b6e3a9c49062d86c13f30cd5a25))

## [0.14.0](https://github.com/JhonatanMedeiros/homora/compare/v0.13.0...v0.14.0) (2026-12-24)


### ⚠ BREAKING CHANGES

* Development, CI and container builds use Bun and bun.lock. Reinstall dependencies with Bun 1.5.0 after removing pnpm node_modules directories. Android Gradle builds still use Node 24.

### build

* migrate Homora tooling and runtime to Bun 1.5 ([#647](https://github.com/JhonatanMedeiros/homora/issues/647)) ([f55ecca](https://github.com/JhonatanMedeiros/homora/commit/f55ecca8796f1dc7c159466b8474fa9e86f12ac0))


### 🚀 New features

* add date order, hour format and time zone preferences ([#663](https://github.com/JhonatanMedeiros/homora/issues/663)) ([88f790c](https://github.com/JhonatanMedeiros/homora/commit/88f790cce2a6f2d11af0ff0a7428247cd6b83b99))
* add opt-in error reports to PostHog ([#652](https://github.com/JhonatanMedeiros/homora/issues/652)) ([ba14644](https://github.com/JhonatanMedeiros/homora/commit/ba1464413fcde84435eab302aa9317799ed1f3ca))
* **clients:** refresh Android and Wear OS visual identity ([#664](https://github.com/JhonatanMedeiros/homora/issues/664)) ([c6797a4](https://github.com/JhonatanMedeiros/homora/commit/c6797a43ca8e1aab141550665057e05522934603))
* **integrations:** add read-only Frigate camera status and events ([#658](https://github.com/JhonatanMedeiros/homora/issues/658)) ([ebe8de7](https://github.com/JhonatanMedeiros/homora/commit/ebe8de79ca4fc28b2cfe3248cd767b61a629e77e))
* log one line per request with its client, device and id ([#620](https://github.com/JhonatanMedeiros/homora/issues/620)) ([23df8b3](https://github.com/JhonatanMedeiros/homora/commit/23df8b3864857e2954ed3438f118a150f069667a))
* review supported agent proposals on the Android phone ([#662](https://github.com/JhonatanMedeiros/homora/issues/662)) ([9095492](https://github.com/JhonatanMedeiros/homora/commit/9095492a749192b34e37b460864e66644a1ce2ce))
* **status:** add public status badges ([#656](https://github.com/JhonatanMedeiros/homora/issues/656)) ([54c7c28](https://github.com/JhonatanMedeiros/homora/commit/54c7c28fa4a2912789295c41fce2b9c49f6c11bf))


### 🩹 Bug fixes

* install the pinned Bun binary for Vercel docs ([#653](https://github.com/JhonatanMedeiros/homora/issues/653)) ([9fed34d](https://github.com/JhonatanMedeiros/homora/commit/9fed34ddb54f096a0c058deefae30960f1597ee4))
* **integrations:** accept connection widgets in page-create proposals ([#661](https://github.com/JhonatanMedeiros/homora/issues/661)) ([5d260fb](https://github.com/JhonatanMedeiros/homora/commit/5d260fb082f58ce207814d792ee22e018cc1e501)), closes [#660](https://github.com/JhonatanMedeiros/homora/issues/660)
* keep Coolify resource states readable in the widget ([#646](https://github.com/JhonatanMedeiros/homora/issues/646)) ([a84a91b](https://github.com/JhonatanMedeiros/homora/commit/a84a91b5dbc892d8310fa36f5988b23d646eb1f4))
* **monitoring:** report ping as not checked when ICMP is not permitted ([#659](https://github.com/JhonatanMedeiros/homora/issues/659)) ([4fa0e67](https://github.com/JhonatanMedeiros/homora/commit/4fa0e67ab9fc937e7fccbd7fee1cba76631a6d0d))
* **settings:** use shared time selects for the theme schedule and hide tab scrollbars ([#665](https://github.com/JhonatanMedeiros/homora/issues/665)) ([ac575ad](https://github.com/JhonatanMedeiros/homora/commit/ac575ad4aa2ece91b9f5910fb7225d9031bc2b0b))


### ⏱️ Performance

* compile the backend ahead of time in the container images ([#654](https://github.com/JhonatanMedeiros/homora/issues/654)) ([86a1fbb](https://github.com/JhonatanMedeiros/homora/commit/86a1fbb1553dc017380933727b211afb2c69240b))


### 📝 Documentation

* note that issue tracking moved to private planning ([#655](https://github.com/JhonatanMedeiros/homora/issues/655)) ([192a5dd](https://github.com/JhonatanMedeiros/homora/commit/192a5dd307fbb32b92c011a7f3ee06fca94ee98f))
* record physical phone and watch validation ([#621](https://github.com/JhonatanMedeiros/homora/issues/621)) ([e93d3ba](https://github.com/JhonatanMedeiros/homora/commit/e93d3baa08d6b50476a692d16b78bcb3d6a6195c)), closes [#415](https://github.com/JhonatanMedeiros/homora/issues/415) [#417](https://github.com/JhonatanMedeiros/homora/issues/417)
* retake the screenshots and script the capture ([#645](https://github.com/JhonatanMedeiros/homora/issues/645)) ([8bcaaaf](https://github.com/JhonatanMedeiros/homora/commit/8bcaaafba7edc828f02fa102d9eb9afce9f93132))

## [0.13.0](https://github.com/JhonatanMedeiros/homora/compare/v0.12.0...v0.13.0) (2026-12-18)


### 🚀 New features

* install newer phone releases from inside the app ([#614](https://github.com/JhonatanMedeiros/homora/issues/614)) ([98e0611](https://github.com/JhonatanMedeiros/homora/commit/98e06117b13b93e5054f7c6c90639107a0f0e43c))
* redesign the phone and watch apps around a home view ([#615](https://github.com/JhonatanMedeiros/homora/issues/615)) ([72491f7](https://github.com/JhonatanMedeiros/homora/commit/72491f749012904e693feb07bce9f7ab28ee7185))


### 🩹 Bug fixes

* improve web navigation and incident overview ([#616](https://github.com/JhonatanMedeiros/homora/issues/616)) ([d784ec2](https://github.com/JhonatanMedeiros/homora/commit/d784ec2a4ce1e94399d36488bf6e0687e4011857))
* match host suggestions against card links ([#612](https://github.com/JhonatanMedeiros/homora/issues/612)) ([87593b2](https://github.com/JhonatanMedeiros/homora/commit/87593b24db68e5caa15a360caaf6ff4e35175144)), closes [#611](https://github.com/JhonatanMedeiros/homora/issues/611)


### 🧩 Dependencies

* update impeccable skill to 4.13.16 ([#613](https://github.com/JhonatanMedeiros/homora/issues/613)) ([3cc926d](https://github.com/JhonatanMedeiros/homora/commit/3cc926d9c0635d94d536daa8bc0fb73863116df4))

## [0.12.0](https://github.com/JhonatanMedeiros/homora/compare/v0.11.0...v0.12.0) (2026-12-18)

### Highlights

- Monitor capacity and heartbeats, manage alerts, and track physical homelab inventory.
- Customize dashboards with Theme Studio, use TV Mode, and connect a Beszel hub in read-only mode.
- Use new phone and watch widgets, shortcuts, and offline history.

### Upgrading

Back up your Homora data before upgrading. This release includes database migrations and adds optional alert configuration settings to the Compose files. Review your deployment configuration and the project’s backup and restore guidance before updating.



### 🚀 New features

* add a durable alert center ([#495](https://github.com/JhonatanMedeiros/homora/issues/495)) ([6a4f7e8](https://github.com/JhonatanMedeiros/homora/commit/6a4f7e8b9181ac9b98e4ecc406601d8c260bf84c))
* add a read-only Beszel integration ([#544](https://github.com/JhonatanMedeiros/homora/issues/544)) ([2969715](https://github.com/JhonatanMedeiros/homora/commit/2969715d69c0c478c840e79da073eb5b2207ca45))
* add capacity monitoring ([#491](https://github.com/JhonatanMedeiros/homora/issues/491)) ([ce6ac02](https://github.com/JhonatanMedeiros/homora/commit/ce6ac02f071cd581dc4b56a218c8a42f3a6134b4))
* add local tools that run in the browser ([#547](https://github.com/JhonatanMedeiros/homora/issues/547)) ([df6df7a](https://github.com/JhonatanMedeiros/homora/commit/df6df7af29c6cb12cd4f7fcc063bb95364af8b0b))
* add native heartbeat monitoring ([#494](https://github.com/JhonatanMedeiros/homora/issues/494)) ([3550857](https://github.com/JhonatanMedeiros/homora/commit/35508572d28fbc9ac10b7b1298ca911c0237f981))
* add six audit features for recovery, state, restore, alert rules and sharing ([#597](https://github.com/JhonatanMedeiros/homora/issues/597)) ([1a11728](https://github.com/JhonatanMedeiros/homora/commit/1a11728dfd0db1108e65be97bd3417412735f459))
* add the physical homelab inventory ([#551](https://github.com/JhonatanMedeiros/homora/issues/551)) ([df3193d](https://github.com/JhonatanMedeiros/homora/commit/df3193d60a5e4a5da2d185ea5d2bf4291388c729))
* animate the entrance into Homora ([#596](https://github.com/JhonatanMedeiros/homora/issues/596)) ([aebc0b3](https://github.com/JhonatanMedeiros/homora/commit/aebc0b3838132d5232ff1ea6b248dfc1f23e25e9))
* **appearance:** add Theme Studio, themes, page looks, wallpapers, icons and dense layouts ([#552](https://github.com/JhonatanMedeiros/homora/issues/552)) ([b70fa1a](https://github.com/JhonatanMedeiros/homora/commit/b70fa1abf72864eaec0fb3b1fbe26f6702b45049))
* **frontend:** add Lamplight motion system, transitions, and reduced-motion setting ([#587](https://github.com/JhonatanMedeiros/homora/issues/587)) ([74dc5eb](https://github.com/JhonatanMedeiros/homora/commit/74dc5eb7d390091b89c6a1ba9ac2f562b0d92d63))
* **frontend:** improve mobile-first agent creation and detail dialogs ([#590](https://github.com/JhonatanMedeiros/homora/issues/590)) ([5de0a8a](https://github.com/JhonatanMedeiros/homora/commit/5de0a8a283aae4de2702699966da968b061632ad))
* **frontend:** polish Host Map, TV Mode, and physical Inventory surfaces ([#586](https://github.com/JhonatanMedeiros/homora/issues/586)) ([8d19a57](https://github.com/JhonatanMedeiros/homora/commit/8d19a577102846065855a870e013aa87318d423a))
* hold alerts when Homora loses connectivity ([#563](https://github.com/JhonatanMedeiros/homora/issues/563)) ([9230778](https://github.com/JhonatanMedeiros/homora/commit/9230778811d550242dc32a90f6a84900a69fd176))
* **knowledge:** add operational memory, reusable runbooks and reviewed MCP proposals ([#542](https://github.com/JhonatanMedeiros/homora/issues/542)) ([157ec66](https://github.com/JhonatanMedeiros/homora/commit/157ec66de4e24083cf4ca89ba90ab89f2fd7ac6a))
* **mcp:** add an optional compact tool surface ([#568](https://github.com/JhonatanMedeiros/homora/issues/568)) ([020c387](https://github.com/JhonatanMedeiros/homora/commit/020c387bf398ed0ae647924a3e6a04255b91cdc3))
* **mcp:** expose and propose card links ([#588](https://github.com/JhonatanMedeiros/homora/issues/588)) ([c99826c](https://github.com/JhonatanMedeiros/homora/commit/c99826cfc111d64a795219130090754eaf95ccbb))
* **mcp:** list only the tools a token's scopes allow ([#564](https://github.com/JhonatanMedeiros/homora/issues/564)) ([b7ebbf9](https://github.com/JhonatanMedeiros/homora/commit/b7ebbf9eccf9cc237a554523b724ce949c72abc2))
* **mobile:** add configurable widgets, shortcuts, offline history and watch complications ([#565](https://github.com/JhonatanMedeiros/homora/issues/565)) ([ba89520](https://github.com/JhonatanMedeiros/homora/commit/ba8952098a285731fea5ac313bcc714afdb9f1e2))
* **playground:** add static interactive playground with six simulated scenarios ([#543](https://github.com/JhonatanMedeiros/homora/issues/543)) ([de6093a](https://github.com/JhonatanMedeiros/homora/commit/de6093a8eb8f5605cf45efd025e42d54e1f16e17))
* streamline home summaries, service filters and maintenance scheduling ([#500](https://github.com/JhonatanMedeiros/homora/issues/500)) ([7e6b532](https://github.com/JhonatanMedeiros/homora/commit/7e6b5321afffaed42e254f15c2504969d7430c08))
* **tv:** add TV Mode with rotating dashboards, local profiles and incident alerts ([#546](https://github.com/JhonatanMedeiros/homora/issues/546)) ([6d4ba37](https://github.com/JhonatanMedeiros/homora/commit/6d4ba3763e62aa1708b914f2a53084b01288a2e3))
* **ui:** add automatic search to FormSelect and bulk group picker ([#592](https://github.com/JhonatanMedeiros/homora/issues/592)) ([eeebef9](https://github.com/JhonatanMedeiros/homora/commit/eeebef9321fe598876ddb07b2aef97083821f588))
* **ui:** add autonomy dial, undo preview, access map and location tree ([#578](https://github.com/JhonatanMedeiros/homora/issues/578)) ([3a8b060](https://github.com/JhonatanMedeiros/homora/commit/3a8b060989dfda9082f82f2f7086197157047560))
* **ui:** add Away Summary, unified FilterMenu and Alert Center decision funnel ([#575](https://github.com/JhonatanMedeiros/homora/issues/575)) ([7367392](https://github.com/JhonatanMedeiros/homora/commit/7367392a03b4f7c858f41f27297963fe66feb77c))
* **ui:** add bulk actions, saved filter presets, palette commands and ergonomics polish ([#585](https://github.com/JhonatanMedeiros/homora/issues/585)) ([83dfd25](https://github.com/JhonatanMedeiros/homora/commit/83dfd25da5a44853b43a335c5f8a8921b13498d1))
* **ui:** add latency ranges, time rulers and a cause impact tree ([#576](https://github.com/JhonatanMedeiros/homora/issues/576)) ([8490999](https://github.com/JhonatanMedeiros/homora/commit/849099906b3481eb2f898251c0f3e8eed915c64d))
* **ui:** add operational decision tables, timelines, breakdowns and inline diffs ([#582](https://github.com/JhonatanMedeiros/homora/issues/582)) ([76c4d16](https://github.com/JhonatanMedeiros/homora/commit/76c4d169c080dd9a3df6f78bb8a450f582bbc9ec))
* **ui:** add right-click menus to service cards and group headings ([#598](https://github.com/JhonatanMedeiros/homora/issues/598)) ([d8c4d4a](https://github.com/JhonatanMedeiros/homora/commit/d8c4d4a48099f256b8f0686d11ce134e633e1862))
* **ui:** personalize dashboard pages and compact monitoring widgets ([#594](https://github.com/JhonatanMedeiros/homora/issues/594)) ([0ae40e2](https://github.com/JhonatanMedeiros/homora/commit/0ae40e26fbfe4b728ef4622ed2d9e3ea9b43fdbb))
* **ui:** unify navigation, page patterns and Lamplight visual hierarchy ([#569](https://github.com/JhonatanMedeiros/homora/issues/569)) ([251f147](https://github.com/JhonatanMedeiros/homora/commit/251f147d5acdb4d9dd51d26305e87bc9cdaef6d9))


### 🩹 Bug fixes

* **beszel:** accept the system ids a real hub returns ([#545](https://github.com/JhonatanMedeiros/homora/issues/545)) ([e646930](https://github.com/JhonatanMedeiros/homora/commit/e646930972d5ac1014ead9088b1cec26d879a799))
* **beszel:** include the stale flag the widget source requires ([#548](https://github.com/JhonatanMedeiros/homora/issues/548)) ([adf4664](https://github.com/JhonatanMedeiros/homora/commit/adf466497d08be97a6793a38403c629df1f043a3))
* close the December audit findings on import, monitoring, alerts and device status ([#593](https://github.com/JhonatanMedeiros/homora/issues/593)) ([923e23e](https://github.com/JhonatanMedeiros/homora/commit/923e23e082e60ade15105dc1ee8de6044112fcfb))
* close the review findings on sharing, rehearsal, alert rules and migration ([#599](https://github.com/JhonatanMedeiros/homora/issues/599)) ([36970dc](https://github.com/JhonatanMedeiros/homora/commit/36970dc1408a4473f4d1df414922abf49c2b4e65))
* **energy:** exclude retired periods from estimates after restoration ([#570](https://github.com/JhonatanMedeiros/homora/issues/570)) ([c98604b](https://github.com/JhonatanMedeiros/homora/commit/c98604b5d5340eedda28f5ddc8bbff0a7aedb107))
* **frontend:** center the command palette search in the header ([#591](https://github.com/JhonatanMedeiros/homora/issues/591)) ([51656a5](https://github.com/JhonatanMedeiros/homora/commit/51656a5ff47c598ae0662821b643a80c2eafbbc4))
* **frontend:** resolve mobile layout, touch targets, tab scroll, and palette key warning ([#589](https://github.com/JhonatanMedeiros/homora/issues/589)) ([bf9b98f](https://github.com/JhonatanMedeiros/homora/commit/bf9b98ffc71117366eb62c623bffaea20e9b5256))
* restrict forwarded address trust to configured proxies ([#562](https://github.com/JhonatanMedeiros/homora/issues/562)) ([30a49e6](https://github.com/JhonatanMedeiros/homora/commit/30a49e60b028fa0741faf1aa5801c88cc375b7e2))
* **ui:** polish Alert Center tabs, Services card readability and Home Summary layout ([#573](https://github.com/JhonatanMedeiros/homora/issues/573)) ([c6c9c75](https://github.com/JhonatanMedeiros/homora/commit/c6c9c75d330112999b8cf260dc0672042c1b0f96))
* **ui:** remove duplicate Home header tabs and move Maintenance under Monitoring ([#571](https://github.com/JhonatanMedeiros/homora/issues/571)) ([9ea1474](https://github.com/JhonatanMedeiros/homora/commit/9ea14746895bb2c009f85cc1b5b554fe173f6897))
* **ui:** use shared shadcn controls across the frontend ([#574](https://github.com/JhonatanMedeiros/homora/issues/574)) ([de0c3cb](https://github.com/JhonatanMedeiros/homora/commit/de0c3cbe40a035f0475cadfd3bcb5d23ee9a6e99))


### ⏱️ Performance

* speed up loading and interaction of the web interface ([#493](https://github.com/JhonatanMedeiros/homora/issues/493)) ([7022321](https://github.com/JhonatanMedeiros/homora/commit/7022321e2e5a141b1064545109ab42deae60381d))
* tune SQLite durability and maintenance, and prune monitoring history in batches ([#584](https://github.com/JhonatanMedeiros/homora/issues/584)) ([fe0558c](https://github.com/JhonatanMedeiros/homora/commit/fe0558c2a2249f3b834167f4539d2f99599ff4aa))


### 🧩 Dependencies

* bump googleapis/release-please-action from 5.0.0 to 5.0.1 ([#496](https://github.com/JhonatanMedeiros/homora/issues/496)) ([04e3a19](https://github.com/JhonatanMedeiros/homora/commit/04e3a1999b132767aa9d6b7fbe593ff5a6de7644))
* bump googleapis/release-please-action from 5.0.1 to 5.0.2 ([#559](https://github.com/JhonatanMedeiros/homora/issues/559)) ([580c60b](https://github.com/JhonatanMedeiros/homora/commit/580c60bcdf0d6074387f47a597922d2e50be43c0))
* bump gradle-wrapper from 9.9.3 to 9.9.4 in /clients/wear ([#560](https://github.com/JhonatanMedeiros/homora/issues/560)) ([4c59ecd](https://github.com/JhonatanMedeiros/homora/commit/4c59ecdd9a4b4ab5ff9d93a20cd92ab5ae38b0fe))
* bump minimatch from 11.0.9 to 11.0.13 ([#549](https://github.com/JhonatanMedeiros/homora/issues/549)) ([2c90562](https://github.com/JhonatanMedeiros/homora/commit/2c9056294317982a4467a52d1a99c4920ac4b750))
* bump node from `f3690d9` to `115c028` ([#558](https://github.com/JhonatanMedeiros/homora/issues/558)) ([7c39aa2](https://github.com/JhonatanMedeiros/homora/commit/7c39aa2cc97d4132c608267e0d8d84b0523436db))
* bump the minor-and-patch group across 1 directory with 26 updates ([#550](https://github.com/JhonatanMedeiros/homora/issues/550)) ([ea2fd41](https://github.com/JhonatanMedeiros/homora/commit/ea2fd41774eab0886cfd27510c9d8e62f0862f2f))
* bump the minor-and-patch group with 7 updates ([#561](https://github.com/JhonatanMedeiros/homora/issues/561)) ([d941037](https://github.com/JhonatanMedeiros/homora/commit/d9410374727e468c8297539d9276c5bccbe96f8c))
* ignore @simplewebauthn/browser 14 until better-auth supports it ([#557](https://github.com/JhonatanMedeiros/homora/issues/557)) ([cf2d4dd](https://github.com/JhonatanMedeiros/homora/commit/cf2d4dddfc41f9d6f11bfe8ce8ef2dada052d308))
* update and manage agent skills ([#583](https://github.com/JhonatanMedeiros/homora/issues/583)) ([8517a23](https://github.com/JhonatanMedeiros/homora/commit/8517a23a15e70fa7d885e12738649927c6241e55))
* update workspace, Expo SDK 58 and Android Gradle dependencies ([#600](https://github.com/JhonatanMedeiros/homora/issues/600)) ([a9e092c](https://github.com/JhonatanMedeiros/homora/commit/a9e092c57142f616e2517578be86c01a444b339c))


### 📝 Documentation

* record the December 2026 audit and the device list limit ([#595](https://github.com/JhonatanMedeiros/homora/issues/595)) ([65295e6](https://github.com/JhonatanMedeiros/homora/commit/65295e652990e41b2b7a3ccc6b5d49966dba9d6f))
* renumber the connectivity references ADR to 0059 ([#566](https://github.com/JhonatanMedeiros/homora/issues/566)) ([a782a07](https://github.com/JhonatanMedeiros/homora/commit/a782a0761961a78d69787a34716db740e0b5fb5d))
* renumber the native home-screen surfaces ADR to 0060 ([#567](https://github.com/JhonatanMedeiros/homora/issues/567)) ([63c1590](https://github.com/JhonatanMedeiros/homora/commit/63c1590162767225f887b6e9c059b5198fab925a))


### 🧰 Improvements

* split large modules into subfolders and guard their size, entry points and import cycles ([#577](https://github.com/JhonatanMedeiros/homora/issues/577)) ([c538fa4](https://github.com/JhonatanMedeiros/homora/commit/c538fa4d2aa6a88fe6f647bc4124cefba157eb3a))

## [0.11.0](https://github.com/JhonatanMedeiros/homora/compare/v0.10.0...v0.11.0) (2026-12-08)

Version 0.11.0 adds migration 0061 for agent auto-approval settings and proposal links. Back up your Homora data before upgrading.


### 🚀 New features

* add linear interface style ([#475](https://github.com/JhonatanMedeiros/homora/issues/475)) ([f3ad773](https://github.com/JhonatanMedeiros/homora/commit/f3ad77360134c411492933687215b7c64d5b0771))
* improve notification channel management ([#476](https://github.com/JhonatanMedeiros/homora/issues/476)) ([6535ab3](https://github.com/JhonatanMedeiros/homora/commit/6535ab3e3620ba78cfe6c0c9c04c4e76e70505be))
* **mcp:** give agents parity with the web UI ([#472](https://github.com/JhonatanMedeiros/homora/issues/472)) ([0ea4d95](https://github.com/JhonatanMedeiros/homora/commit/0ea4d95afd59c12fa1e2afaaaf65f14603eda3a5))


### 🩹 Bug fixes

* **e2e:** reuse one Docker network per run to avoid ERR_NETWORK_CHANGED ([#473](https://github.com/JhonatanMedeiros/homora/issues/473)) ([f9c4040](https://github.com/JhonatanMedeiros/homora/commit/f9c404029e5a535b2e3219b235a1821d22515ceb))


### 🧩 Dependencies

* bump actions/setup-node from 7.1.0 to 7.2.0 ([#479](https://github.com/JhonatanMedeiros/homora/issues/479)) ([81a2365](https://github.com/JhonatanMedeiros/homora/commit/81a2365009bfcd8530df576ab71343532c248331))
* bump androidx.compose:compose-bom in /clients/wear ([#484](https://github.com/JhonatanMedeiros/homora/issues/484)) ([0d4031a](https://github.com/JhonatanMedeiros/homora/commit/0d4031a297965c883e13bbc66688bf2cfa51df9b))
* bump node from `01d566e` to `f3690d9` ([#478](https://github.com/JhonatanMedeiros/homora/issues/478)) ([de2cfd6](https://github.com/JhonatanMedeiros/homora/commit/de2cfd6b3d33180cfbeb96d14a3fe8218cd52cbe))
* bump org.jetbrains.kotlin.plugin.compose in /clients/wear ([#485](https://github.com/JhonatanMedeiros/homora/issues/485)) ([986ff62](https://github.com/JhonatanMedeiros/homora/commit/986ff62ae31a7fa296e1377fda516cb9f78f8aa0))
* bump the minor-and-patch group across 1 directory with 15 updates ([#486](https://github.com/JhonatanMedeiros/homora/issues/486)) ([6eb5f03](https://github.com/JhonatanMedeiros/homora/commit/6eb5f0325739953e1fd3ed16259119e0f1b1ba41))


### 🧰 Improvements

* enforce cleared lint rules and count warnings per file ([#482](https://github.com/JhonatanMedeiros/homora/issues/482)) ([207b05e](https://github.com/JhonatanMedeiros/homora/commit/207b05ee32b1cd48fda62061c5b1c31bdf895768))
* enforce the ten-import limit per file ([#487](https://github.com/JhonatanMedeiros/homora/issues/487)) ([d7ae2e4](https://github.com/JhonatanMedeiros/homora/commit/d7ae2e48f88d71da64090a9913c476818282276b))
* fail lint on any warning and drop the warning ratchet ([#489](https://github.com/JhonatanMedeiros/homora/issues/489)) ([e7a78f9](https://github.com/JhonatanMedeiros/homora/commit/e7a78f926fae14867e80b0da3d9e6f73ff54db69))
* replace brand mark with isometric homelab node ([#471](https://github.com/JhonatanMedeiros/homora/issues/471)) ([1e9907c](https://github.com/JhonatanMedeiros/homora/commit/1e9907cd2c7e0dde423181a40f3007c4f0f791d1))
* require a reason for each await in a loop ([#488](https://github.com/JhonatanMedeiros/homora/issues/488)) ([79393bd](https://github.com/JhonatanMedeiros/homora/commit/79393bd9c69f598501ab6a890913d58b2f3d3300))
* split the app into vertical modules with typed contracts, React Query and Drizzle ([#477](https://github.com/JhonatanMedeiros/homora/issues/477)) ([364718e](https://github.com/JhonatanMedeiros/homora/commit/364718e780bc6edc372ef1fda74ba4b7983c1e8b))
* validate every API answer by its contract and guard prepared SQL ([#483](https://github.com/JhonatanMedeiros/homora/issues/483)) ([1a355e8](https://github.com/JhonatanMedeiros/homora/commit/1a355e8240b6bdc72da993a6d85cc170a69d0dea))

## [0.10.0](https://github.com/JhonatanMedeiros/homora/compare/v0.9.0...v0.10.0) (2026-12-04)


### Database migrations and upgrades

Version 0.10.0 adds migrations 0057–0060 for incident updates and manual incidents, remote agent checks, SMTP configuration, and performance indexes. Back up your Homora data before upgrading.


### 🚀 New features

* **agent:** run checks from remote networks with the push agent ([#455](https://github.com/JhonatanMedeiros/homora/issues/455)) ([3412da4](https://github.com/JhonatanMedeiros/homora/commit/3412da47e6e6cdbf6db4c4735e9cb25f32c3d260))
* **api:** add read-only scoped REST API ([#452](https://github.com/JhonatanMedeiros/homora/issues/452)) ([d8083f2](https://github.com/JhonatanMedeiros/homora/commit/d8083f2e5dfde5ed3ae3329e553aef10af11c237))
* identify builds without a release tag ([#450](https://github.com/JhonatanMedeiros/homora/issues/450)) ([17ae1b0](https://github.com/JhonatanMedeiros/homora/commit/17ae1b0f1b407d603cebf5cfec6a9a5cef976076))
* **monitoring:** add incident updates and manual incidents ([#454](https://github.com/JhonatanMedeiros/homora/issues/454)) ([493589d](https://github.com/JhonatanMedeiros/homora/commit/493589ddc35913d1c11c4598b91625702542c542))
* **monitoring:** add PostgreSQL, MySQL and Redis checks ([#449](https://github.com/JhonatanMedeiros/homora/issues/449)) ([68478bf](https://github.com/JhonatanMedeiros/homora/commit/68478bfacdbc59f9d4a9e7ca2f1efbc833bd595a)), closes [#442](https://github.com/JhonatanMedeiros/homora/issues/442)
* **notifications:** add Slack channel ([dbe6d34](https://github.com/JhonatanMedeiros/homora/commit/dbe6d341cce7b62b7bb5f22a5246767f72bff20c))
* **notifications:** add SMTP email channel ([#453](https://github.com/JhonatanMedeiros/homora/issues/453)) ([3400e78](https://github.com/JhonatanMedeiros/homora/commit/3400e780daf9fba189a6e0615748db77ecdeba8b))
* **notifications:** sign webhook deliveries ([#451](https://github.com/JhonatanMedeiros/homora/issues/451)) ([8c2ecc9](https://github.com/JhonatanMedeiros/homora/commit/8c2ecc9e2bc4b2ccdec368e88b2fc7ffa0fd84ae))
* **onboarding:** add a getting started checklist to the Home ([#467](https://github.com/JhonatanMedeiros/homora/issues/467)) ([9a4d14d](https://github.com/JhonatanMedeiros/homora/commit/9a4d14d170df6265206115daf56ee7a09b2ec5bd)), closes [#459](https://github.com/JhonatanMedeiros/homora/issues/459)


### 🩹 Bug fixes

* **frontend:** give every control a 44 px touch target on phones ([#448](https://github.com/JhonatanMedeiros/homora/issues/448)) ([71ce7fe](https://github.com/JhonatanMedeiros/homora/commit/71ce7fe6fc74431a26dc0a3d2fc3bd3b95ce13ce))
* harden security headers, OIDC probing, database pruning and background polling ([#458](https://github.com/JhonatanMedeiros/homora/issues/458)) ([e4fbc3f](https://github.com/JhonatanMedeiros/homora/commit/e4fbc3fb7595e026f173cd910e27a93df8818b16))


### 🔐 Security

* refuse framing on every response ([#447](https://github.com/JhonatanMedeiros/homora/issues/447)) ([4616970](https://github.com/JhonatanMedeiros/homora/commit/4616970ce697fd0dab838e7650b2f44574e3b771)), closes [#438](https://github.com/JhonatanMedeiros/homora/issues/438)


### 🧩 Dependencies

* bump @types/node from 24.19.4 to 26.6.11 ([#465](https://github.com/JhonatanMedeiros/homora/issues/465)) ([0c797b9](https://github.com/JhonatanMedeiros/homora/commit/0c797b97f62566013ab3c2625cf4b97a2bcbece0))
* bump com.google.android.gms:play-services-wearable ([#464](https://github.com/JhonatanMedeiros/homora/issues/464)) ([7643b0f](https://github.com/JhonatanMedeiros/homora/commit/7643b0f70c8cb3afad1f9b561c91da3743241d54))
* bump gradle-wrapper from 9.6.1 to 9.9.3 in /clients/wear ([#466](https://github.com/JhonatanMedeiros/homora/issues/466)) ([6e93b8e](https://github.com/JhonatanMedeiros/homora/commit/6e93b8ecb1c4e3812bc1534622a698a1d9327052))
* bump nginx from 1.29-alpine to 1.31-alpine ([#461](https://github.com/JhonatanMedeiros/homora/issues/461)) ([18a48ca](https://github.com/JhonatanMedeiros/homora/commit/18a48ca58cf32580cc32a09fab30e219010547d8))
* bump org.json:json from 20250517 to 20260814 in /clients/wear ([#462](https://github.com/JhonatanMedeiros/homora/issues/462)) ([d0bb597](https://github.com/JhonatanMedeiros/homora/commit/d0bb597383057ba8a061fe8dfae3e214e75d3878))
* bump the minor-and-patch group with 16 updates ([#463](https://github.com/JhonatanMedeiros/homora/issues/463)) ([cc3bfca](https://github.com/JhonatanMedeiros/homora/commit/cc3bfca682e5b7f9c1c17a2f660cd15b3e431b6f))


### 📝 Documentation

* record live validation of six integrations ([#457](https://github.com/JhonatanMedeiros/homora/issues/457)) ([04095f6](https://github.com/JhonatanMedeiros/homora/commit/04095f6d0aa3f4d3f4b82a481a47645a197c19c1))


### 🧰 Improvements

* separate capability boundaries and the monitor read model ([#460](https://github.com/JhonatanMedeiros/homora/issues/460)) ([4d68292](https://github.com/JhonatanMedeiros/homora/commit/4d68292f62f2a0fad3166c6655e122f5debc82d8))

## [0.9.0](https://github.com/JhonatanMedeiros/homora/compare/v0.8.0...v0.9.0) (2026-12-01)


### Privacy note

Device tokens can read service names and sanitized HTTP(S) addresses (with usernames and passwords removed). Protect tokens: a leaked token may reveal internal service URLs.


### 🚀 New features

* arrange and connect services on the service map ([#409](https://github.com/JhonatanMedeiros/homora/issues/409)) ([466e3a1](https://github.com/JhonatanMedeiros/homora/commit/466e3a168923d6c0c28d44e1ab84b6f941fe458d))
* **devices:** send groups, favorites, degraded state and service addresses to the apps ([#425](https://github.com/JhonatanMedeiros/homora/issues/425)) ([a355262](https://github.com/JhonatanMedeiros/homora/commit/a355262370fbc2c9d51bbb3e6d88ce40f7cada24))
* **mobile:** add app navigation, a settings screen and a light theme ([#426](https://github.com/JhonatanMedeiros/homora/issues/426)) ([15dbb50](https://github.com/JhonatanMedeiros/homora/commit/15dbb50fa36caf257c1774201c5db1d97bc9249b))
* **mobile:** add hosts, multiple servers and update notices ([#432](https://github.com/JhonatanMedeiros/homora/issues/432)) ([f811adc](https://github.com/JhonatanMedeiros/homora/commit/f811adcc124ad1d64ca5052dcdd9f8945e313b4b))
* **mobile:** add service cards, details, incidents and widget links ([#427](https://github.com/JhonatanMedeiros/homora/issues/427)) ([ee0419e](https://github.com/JhonatanMedeiros/homora/commit/ee0419ed5b560abbc10418ed06904b37ed6ef053))
* **mobile:** notify outages and fix background refresh on Android 15 ([#429](https://github.com/JhonatanMedeiros/homora/issues/429)) ([d97c963](https://github.com/JhonatanMedeiros/homora/commit/d97c963bc8a0adace0c38496f7f7e07eaccd8188))
* **wear:** add service detail and name the main problem on watch surfaces ([#428](https://github.com/JhonatanMedeiros/homora/issues/428)) ([3c3b6f9](https://github.com/JhonatanMedeiros/homora/commit/3c3b6f98ad9d9e4c9684dcd0900a7f0fbbcfc9fa))


### 🧩 Dependencies

* bump cross-spawn from 7.0.6 to 7.1.2 ([#430](https://github.com/JhonatanMedeiros/homora/issues/430)) ([792dfd1](https://github.com/JhonatanMedeiros/homora/commit/792dfd19e5b32b8348f8d55485d44d4cfa0c4890))


### 🧰 Improvements

* enforce module boundaries and tighten project checks ([#431](https://github.com/JhonatanMedeiros/homora/issues/431)) ([4a91e58](https://github.com/JhonatanMedeiros/homora/commit/4a91e5875edbd2240367ba7be32a072ac4ace814))

## [0.8.0](https://github.com/JhonatanMedeiros/homora/compare/v0.7.0...v0.8.0) (2026-11-30)


### Upgrade notes

Migration 0055 adds the `device_tokens` table and preserves existing data.


### 🚀 New features

* add Android phone and Wear OS status apps ([#398](https://github.com/JhonatanMedeiros/homora/issues/398)) ([a73294d](https://github.com/JhonatanMedeiros/homora/commit/a73294d0e54c0c781980c9e9d737463f47e25c2b))
* pair the phone app by QR code and add smaller widgets ([#403](https://github.com/JhonatanMedeiros/homora/issues/403)) ([146e3d9](https://github.com/JhonatanMedeiros/homora/commit/146e3d9869c6939db00029b0cb6311da8ec7227c))
* share design tokens across web and Android ([#405](https://github.com/JhonatanMedeiros/homora/issues/405)) ([740833b](https://github.com/JhonatanMedeiros/homora/commit/740833be35324e589209957d25ccc5e0b28c378a))
* show Docker containers that need attention ([#406](https://github.com/JhonatanMedeiros/homora/issues/406)) ([8ea02c0](https://github.com/JhonatanMedeiros/homora/commit/8ea02c050f333c10327ab023d13a971dbb72273c))


### 🔐 Security

* **mobile:** override minimatch to fix GHSA-g3hv-75wg-m249 ([#402](https://github.com/JhonatanMedeiros/homora/issues/402)) ([355c0df](https://github.com/JhonatanMedeiros/homora/commit/355c0df0abd0fc4f09c7e72a7b5e431280292d39))


### 🧩 Dependencies

* bump @testing-library/jest-dom from 7.0.1 to 8.0.0 ([#395](https://github.com/JhonatanMedeiros/homora/issues/395)) ([dccf2b7](https://github.com/JhonatanMedeiros/homora/commit/dccf2b730c58bb13d4ebe22c38e28bb101d26c66))
* bump the minor-and-patch group across 1 directory with 19 updates ([#400](https://github.com/JhonatanMedeiros/homora/issues/400)) ([584dfb3](https://github.com/JhonatanMedeiros/homora/commit/584dfb3298b07c7cf5d68f9eb981242d986184c0))
* bump typescript from 6.0.3 to 7.0.2 ([#396](https://github.com/JhonatanMedeiros/homora/issues/396)) ([ba572dd](https://github.com/JhonatanMedeiros/homora/commit/ba572dd3ba0af8a50effd36c74f819ba7eb4198b))


### 📝 Documentation

* standardize agent instructions and add branch checks ([#399](https://github.com/JhonatanMedeiros/homora/issues/399)) ([851a7ee](https://github.com/JhonatanMedeiros/homora/commit/851a7ee50873b312c63ade1b63ec2dffbdda30be))
* sync the integration and widget catalogs ([#407](https://github.com/JhonatanMedeiros/homora/issues/407)) ([fa65864](https://github.com/JhonatanMedeiros/homora/commit/fa6586464a07f97be42a19a0ae56777c657c5357))

## [0.7.0](https://github.com/JhonatanMedeiros/homora/compare/v0.6.0...v0.7.0) (2026-11-29)


### 🚀 New features

* allow agents to propose connection deletion ([#388](https://github.com/JhonatanMedeiros/homora/issues/388)) ([b7b93a6](https://github.com/JhonatanMedeiros/homora/commit/b7b93a67db1a5fd51e42338d023a655b616b5977))
* **ui:** make the Summary a customizable widget grid ([#392](https://github.com/JhonatanMedeiros/homora/issues/392)) ([3945046](https://github.com/JhonatanMedeiros/homora/commit/39450460294518c480d286bb0e4673ba0ae0930c))
* **ui:** unify the app shell, add a health Home and improve the phone experience ([#390](https://github.com/JhonatanMedeiros/homora/issues/390)) ([5e84b9f](https://github.com/JhonatanMedeiros/homora/commit/5e84b9f47b0cddb1308e524e9184c6d51bc164f9))


### 🩹 Bug fixes

* synchronize proposal updates ([#389](https://github.com/JhonatanMedeiros/homora/issues/389)) ([055bd6a](https://github.com/JhonatanMedeiros/homora/commit/055bd6aedec22a7ed3537f48c771164a94225813))

### Upgrade notes

- Back up the database before upgrading to 0.7.0. Migrations 0053–0054 add saved Summary layouts and seed eleven Summary widgets per page. Homora versions before 0.7.0 may show these widget types as unsupported; plan before downgrading.
- Configuration exports use format version 7; older exports remain importable. The Summary is now the home route, with service cards at `/services`; the sidebar and Ctrl/⌘ B shortcut are removed. Review custom CSS that depends on the previous shell.

## [0.6.0](https://github.com/JhonatanMedeiros/homora/compare/v0.5.0...v0.6.0) (2026-11-27)


### 🚀 New features

* add AI shortcuts to command palette ([#353](https://github.com/JhonatanMedeiros/homora/issues/353)) ([d4c16b9](https://github.com/JhonatanMedeiros/homora/commit/d4c16b9786490227c4d5fbc1f3f9b5d4a4f80e78))
* add evidence-based incident investigation ([#362](https://github.com/JhonatanMedeiros/homora/issues/362)) ([3c1b7db](https://github.com/JhonatanMedeiros/homora/commit/3c1b7db6e737d59163cddf03f269e6eceb29359c))
* add evidence-based operational summary ([#359](https://github.com/JhonatanMedeiros/homora/issues/359)) ([492b99b](https://github.com/JhonatanMedeiros/homora/commit/492b99b3fe51ea3a12f24891165dd697febfd95f))
* add Healthchecks jobs widget ([#358](https://github.com/JhonatanMedeiros/homora/issues/358)) ([21f9926](https://github.com/JhonatanMedeiros/homora/commit/21f9926f9671e99caff64e8ddc2d47881d16aac5))
* add Home Assistant entities widget ([#344](https://github.com/JhonatanMedeiros/homora/issues/344)) ([b7da983](https://github.com/JhonatanMedeiros/homora/commit/b7da983c7450cf0d7ebc11df43e1880f6b739e7f))
* add optional OIDC sign-in for the administrator account ([#374](https://github.com/JhonatanMedeiros/homora/issues/374)) ([df51815](https://github.com/JhonatanMedeiros/homora/commit/df5181513459d7e5cba4b60e2909596bd0676ee3)), closes [#147](https://github.com/JhonatanMedeiros/homora/issues/147)
* assess monitoring coverage gaps ([#363](https://github.com/JhonatanMedeiros/homora/issues/363)) ([aa3c4e4](https://github.com/JhonatanMedeiros/homora/commit/aa3c4e4462f02e0c254bd7112bc6b57c600a62b4))
* assess potential dependency impact ([#373](https://github.com/JhonatanMedeiros/homora/issues/373)) ([27a9d03](https://github.com/JhonatanMedeiros/homora/commit/27a9d039058ee389b4a0b54d7b392284ee98214d))
* assist maintenance planning and review ([#375](https://github.com/JhonatanMedeiros/homora/issues/375)) ([751eb49](https://github.com/JhonatanMedeiros/homora/commit/751eb4902aa3699997b0c1348216b5fecff369f6))
* configure the OIDC provider from the interface ([#382](https://github.com/JhonatanMedeiros/homora/issues/382)) ([2125ac9](https://github.com/JhonatanMedeiros/homora/commit/2125ac96645fb8877b69c2261162d34eef24e891)), closes [#380](https://github.com/JhonatanMedeiros/homora/issues/380)
* **mcp:** let agents create and remove page widgets through a reviewed proposal ([#340](https://github.com/JhonatanMedeiros/homora/issues/340)) ([fbf5315](https://github.com/JhonatanMedeiros/homora/commit/fbf531536ff4836aff6807546546847f2c587426)), closes [#338](https://github.com/JhonatanMedeiros/homora/issues/338)
* show service names in evidence views ([#371](https://github.com/JhonatanMedeiros/homora/issues/371)) ([82b0ed6](https://github.com/JhonatanMedeiros/homora/commit/82b0ed6e6b090512d4d3f2195c2c175c36ad5e9e))
* **ui:** give the pages their own bar and a full page list ([#342](https://github.com/JhonatanMedeiros/homora/issues/342)) ([76090ff](https://github.com/JhonatanMedeiros/homora/commit/76090ffb2e9a804d9fcbec92d688b7f67d53e41b))
* **ui:** polish the add-widget dialog ([#336](https://github.com/JhonatanMedeiros/homora/issues/336)) ([ec9d0ed](https://github.com/JhonatanMedeiros/homora/commit/ec9d0ed46c9c85d7a79027fdc6aa1488ebeeafa4))
* **ui:** redesign the service map with health, filters, load meters and a docked panel ([#352](https://github.com/JhonatanMedeiros/homora/issues/352)) ([9b4c8af](https://github.com/JhonatanMedeiros/homora/commit/9b4c8afa64314c8e4e7cda091100e5ea3ccf28e3))
* **ui:** show probes in the rail on two lines with a health summary ([#341](https://github.com/JhonatanMedeiros/homora/issues/341)) ([8a30944](https://github.com/JhonatanMedeiros/homora/commit/8a3094422de1918f3245f2c8d1a4f5a6ca47c493))


### 🩹 Bug fixes

* group overlapping incident hypotheses ([#369](https://github.com/JhonatanMedeiros/homora/issues/369)) ([ddb7835](https://github.com/JhonatanMedeiros/homora/commit/ddb7835a1d7f1538ef38a92720c92874219de9c5))
* harden OIDC linking, sign-in verification and failure feedback ([#379](https://github.com/JhonatanMedeiros/homora/issues/379)) ([91ae834](https://github.com/JhonatanMedeiros/homora/commit/91ae8348fc9f91becf49fb2b5ca2075568eb49f8))
* improve UI contrast, accessibility and mobile Home ([#361](https://github.com/JhonatanMedeiros/homora/issues/361)) ([78e99f7](https://github.com/JhonatanMedeiros/homora/commit/78e99f71e5fee493883070062f0fa0a2d7a28f39))
* keep statuses honest and protect the service form ([#368](https://github.com/JhonatanMedeiros/homora/issues/368)) ([7226d59](https://github.com/JhonatanMedeiros/homora/commit/7226d59bffd3458b2bb18d5525beca39e8cb1966))
* keep the OIDC sign-in button after signing out ([#376](https://github.com/JhonatanMedeiros/homora/issues/376)) ([96ab739](https://github.com/JhonatanMedeiros/homora/commit/96ab739c23e39b80865f2ead70926da9f6487a80))
* **mcp:** validate propose_batch items in order and name the invalid item ([#339](https://github.com/JhonatanMedeiros/homora/issues/339)) ([2391d73](https://github.com/JhonatanMedeiros/homora/commit/2391d7348cd0b10b28ceac184b9b8932eb42bb73)), closes [#337](https://github.com/JhonatanMedeiros/homora/issues/337)
* report missing incidents to mcp agents ([#370](https://github.com/JhonatanMedeiros/homora/issues/370)) ([25982e5](https://github.com/JhonatanMedeiros/homora/commit/25982e520fd5e93ce611c84c87e04f60fe417f8e))
* ship the recovery scripts in the container image ([#385](https://github.com/JhonatanMedeiros/homora/issues/385)) ([fca3b88](https://github.com/JhonatanMedeiros/homora/commit/fca3b889dbb6cc765b15d161bd5b18e178c0b87a))
* stop notification rows overlapping on touch screens ([#360](https://github.com/JhonatanMedeiros/homora/issues/360)) ([09d088f](https://github.com/JhonatanMedeiros/homora/commit/09d088f4756f6ddf3bc14a63464e58fbae9b0ff7))


### 🔐 Security

* require a session for percent-encoded API paths ([#383](https://github.com/JhonatanMedeiros/homora/issues/383)) ([09beb22](https://github.com/JhonatanMedeiros/homora/commit/09beb22a012c9faeb8a50657f94377c145347492))


### 📝 Documentation

* define evidence and AI assistance boundaries ([255572c](https://github.com/JhonatanMedeiros/homora/commit/255572c96b1093728c839d50c77cb6634fe03bf1))
* require a published signing key for the OIDC provider ([#378](https://github.com/JhonatanMedeiros/homora/issues/378)) ([c129267](https://github.com/JhonatanMedeiros/homora/commit/c129267d27977106ad9c7eb2496ae857d5c553b8))

### Upgrade notes

- Before upgrading to 0.6.0, take and verify a restorable backup of the database, and keep the `.key` file with it. OIDC sign-in is optional; configure an HTTPS issuer with a matching issuer URL, an email claim, and a published signing key. For a private CA, mount its certificate and set `NODE_EXTRA_CA_CERTS`.

## [0.5.0](https://github.com/JhonatanMedeiros/homora/compare/v0.4.0...v0.5.0) (2026-11-24)


### 🚀 New features

* add certificate expiry widget ([#304](https://github.com/JhonatanMedeiros/homora/issues/304)) ([63e610e](https://github.com/JhonatanMedeiros/homora/commit/63e610ebc0344769eb4e2a2717e91c143cc26387))
* add maintenance schedule widget ([#303](https://github.com/JhonatanMedeiros/homora/issues/303)) ([47a324d](https://github.com/JhonatanMedeiros/homora/commit/47a324d450c72a17ce712d446c707bbe6c5d415b))
* add service latency history widget ([#305](https://github.com/JhonatanMedeiros/homora/issues/305)) ([e132322](https://github.com/JhonatanMedeiros/homora/commit/e132322b11f602ea3e8a4e572a1e498556828413))
* **connections:** keep the connection dialog compact and scrollable ([#327](https://github.com/JhonatanMedeiros/homora/issues/327)) ([c67fd72](https://github.com/JhonatanMedeiros/homora/commit/c67fd72be8ec8366a9637edff466471aca1c20f8))
* **integrations:** add TP-Link Omada Controller integration and network widget ([#324](https://github.com/JhonatanMedeiros/homora/issues/324)) ([0edd23d](https://github.com/JhonatanMedeiros/homora/commit/0edd23d5168c6129a6c2d91d930cf73ccb9e366e))
* **integrations:** add weather source contract and multi-provider support ([#289](https://github.com/JhonatanMedeiros/homora/issues/289)) ([6b2bc78](https://github.com/JhonatanMedeiros/homora/commit/6b2bc78ea528fbec62bee03049475846ce39a07b))
* **integrations:** document CA and internal host mapping for self-signed controllers ([#328](https://github.com/JhonatanMedeiros/homora/issues/328)) ([de24847](https://github.com/JhonatanMedeiros/homora/commit/de248473fed9118a8d8af304308c37b8148817cf)), closes [#326](https://github.com/JhonatanMedeiros/homora/issues/326)
* **notifications:** redesign the bell popup ([#322](https://github.com/JhonatanMedeiros/homora/issues/322)) ([13ae0f8](https://github.com/JhonatanMedeiros/homora/commit/13ae0f8a3d3ddcf59e287e148df019b47169a4ef))
* **ui:** use the attachment component for file fields ([#331](https://github.com/JhonatanMedeiros/homora/issues/331)) ([52ac6bb](https://github.com/JhonatanMedeiros/homora/commit/52ac6bb764deddefb0c26da30d2dff2086bbfac0))
* **widgets:** add a Coolify resources widget (INT-04) ([#320](https://github.com/JhonatanMedeiros/homora/issues/320)) ([8aee2a3](https://github.com/JhonatanMedeiros/homora/commit/8aee2a32b08d7b44408d064f482f9839a8fcd59b))
* **widgets:** add an Uptime Kuma monitor states widget (INT-03) ([#318](https://github.com/JhonatanMedeiros/homora/issues/318)) ([bd259a6](https://github.com/JhonatanMedeiros/homora/commit/bd259a652bc7e25ca8b45a836eb2203f4c5f3cc1))
* **widgets:** add availability widget (MON-04) ([#296](https://github.com/JhonatanMedeiros/homora/issues/296)) ([#299](https://github.com/JhonatanMedeiros/homora/issues/299)) ([086bfc2](https://github.com/JhonatanMedeiros/homora/commit/086bfc27f6bc744d221a5fc54568f673b0076759))
* **widgets:** add current weather and short forecast widget ([#290](https://github.com/JhonatanMedeiros/homora/issues/290)) ([ad03ced](https://github.com/JhonatanMedeiros/homora/commit/ad03cedc6bcef1c64f87e83905eed80301a3d271))
* **widgets:** add domain-expiry widget (EXT-05) ([#294](https://github.com/JhonatanMedeiros/homora/issues/294)) ([72fd5a6](https://github.com/JhonatanMedeiros/homora/commit/72fd5a6025897ec88873494f0c2c04f803ae1974))
* **widgets:** add public IP address widget ([#295](https://github.com/JhonatanMedeiros/homora/issues/295)) ([8d072a8](https://github.com/JhonatanMedeiros/homora/commit/8d072a8cfd9c1979b6379273e882d372813c6cdb))
* **widgets:** add quick links widget ([#298](https://github.com/JhonatanMedeiros/homora/issues/298)) ([52754f3](https://github.com/JhonatanMedeiros/homora/commit/52754f31214245c816849f95003e7b48312ad06b))
* **widgets:** add RSS/Atom feed widget ([#286](https://github.com/JhonatanMedeiros/homora/issues/286)) ([168aca7](https://github.com/JhonatanMedeiros/homora/commit/168aca7f2ed64e9846da5c2602f9d7bb2fc43a9f))
* **widgets:** improve widget gallery and add live preview in dialog ([#291](https://github.com/JhonatanMedeiros/homora/issues/291)) ([ad0a990](https://github.com/JhonatanMedeiros/homora/commit/ad0a99006ccc9af35dc452f41c9412cef42cf6e4))


### 🩹 Bug fixes

* **compose:** honor HOMORA_EXTRA_HOST in the main compose file ([#329](https://github.com/JhonatanMedeiros/homora/issues/329)) ([f1d605d](https://github.com/JhonatanMedeiros/homora/commit/f1d605d2c016e4362c15c939474660d3386dab1f))
* **connections:** authorize private networks explicitly and report a clear reason ([#334](https://github.com/JhonatanMedeiros/homora/issues/334)) ([18d63a6](https://github.com/JhonatanMedeiros/homora/commit/18d63a60b7391f371dc7657f40c1f0a5a37b7492))
* harden monitoring TLS, error handling, SQLite concurrency, and clean up dead code and docs ([#284](https://github.com/JhonatanMedeiros/homora/issues/284)) ([caab2f4](https://github.com/JhonatanMedeiros/homora/commit/caab2f45c75fc7b6890b6a751c838d1847e7f878))
* make probe dialog scrollable with fixed header and footer ([#311](https://github.com/JhonatanMedeiros/homora/issues/311)) ([d244b6d](https://github.com/JhonatanMedeiros/homora/commit/d244b6ded5f9ad7bca91e2a57e3d09956e4a8363))
* match widget skeleton to card layout ([#316](https://github.com/JhonatanMedeiros/homora/issues/316)) ([ab77432](https://github.com/JhonatanMedeiros/homora/commit/ab7743235b81e1ac8197ccb107d0e9f8ea04654e))
* **ui:** center the Pi-hole icon and add the Omada brand icon ([#333](https://github.com/JhonatanMedeiros/homora/issues/333)) ([6fedd7b](https://github.com/JhonatanMedeiros/homora/commit/6fedd7b17fb1ff7416a5e227f37f7e5a32646ef5))
* **ui:** restore pointer cursor on interactive controls ([#325](https://github.com/JhonatanMedeiros/homora/issues/325)) ([d7fa389](https://github.com/JhonatanMedeiros/homora/commit/d7fa38934dfa9f10c29cc661f76e3e9ace84443e))
* **widgets:** validate quick link URLs before submit ([#319](https://github.com/JhonatanMedeiros/homora/issues/319)) ([5eac190](https://github.com/JhonatanMedeiros/homora/commit/5eac1902242aead45d2ad399f4cbd5f8145055da))


### 🧩 Dependencies

* bump nginx from 1.27-alpine to 1.29-alpine ([#306](https://github.com/JhonatanMedeiros/homora/issues/306)) ([67e1547](https://github.com/JhonatanMedeiros/homora/commit/67e1547a9d1fa9c84bcd334965d7cc2db09afb39))
* bump the minor-and-patch group with 12 updates ([#308](https://github.com/JhonatanMedeiros/homora/issues/308)) ([ea75b5d](https://github.com/JhonatanMedeiros/homora/commit/ea75b5d9db9109ba97f2433ae89532fd2c881fd8))


### 📝 Documentation

* add a widget gallery and tighten the user guide ([#330](https://github.com/JhonatanMedeiros/homora/issues/330)) ([204c9c5](https://github.com/JhonatanMedeiros/homora/commit/204c9c5d453bf6826239e505383b59f19af11ed6))

## [0.4.0](https://github.com/JhonatanMedeiros/homora/compare/v0.3.0...v0.4.0) (2026-11-17)


### 🚀 New features

* add countdown page widget ([#264](https://github.com/JhonatanMedeiros/homora/issues/264)) ([e33b2f7](https://github.com/JhonatanMedeiros/homora/commit/e33b2f7ff04e026c7b866588fad1840f44df6e3a))
* add current problems widget ([#277](https://github.com/JhonatanMedeiros/homora/issues/277)) ([eb3bf86](https://github.com/JhonatanMedeiros/homora/commit/eb3bf86fac52b9d9f7eedae5575db158cdd46966))
* add homelab status summary widget ([#275](https://github.com/JhonatanMedeiros/homora/issues/275)) ([683b6f2](https://github.com/JhonatanMedeiros/homora/commit/683b6f203d7ad1abf7a70d5e557b89277cc27b6c))
* add internal monitoring sources for widgets ([#274](https://github.com/JhonatanMedeiros/homora/issues/274)) ([efbbc0d](https://github.com/JhonatanMedeiros/homora/commit/efbbc0dafa7fd47077a4e92281334f09be3fc80d))
* add monthly calendar widget ([#273](https://github.com/JhonatanMedeiros/homora/issues/273)) ([f1446d9](https://github.com/JhonatanMedeiros/homora/commit/f1446d9cbca8a01b18d48c9755a2fb6ecf99a4e7))
* add recent incidents widget ([#276](https://github.com/JhonatanMedeiros/homora/issues/276)) ([b93c2f9](https://github.com/JhonatanMedeiros/homora/commit/b93c2f9c2ba1ed16bb6aef0e6a368addfa49a402))
* add widget scaffolding and enforce module boundaries ([#271](https://github.com/JhonatanMedeiros/homora/issues/271)) ([f79aad1](https://github.com/JhonatanMedeiros/homora/commit/f79aad1f8be0025f12f75dc281a848f8f20e1719))
* center command palette search bar in header and improve page overflow navigation ([#280](https://github.com/JhonatanMedeiros/homora/issues/280)) ([4493ea7](https://github.com/JhonatanMedeiros/homora/commit/4493ea7ad301151e7fe0498551af3b3158e46afb))
* extract @homora/utils package and consolidate shared contracts ([#278](https://github.com/JhonatanMedeiros/homora/issues/278)) ([a199aae](https://github.com/JhonatanMedeiros/homora/commit/a199aae7ac83c367d8b1906fa9a5aa374c4213a2))
* improve monitoring notification messages ([#253](https://github.com/JhonatanMedeiros/homora/issues/253)) ([f9a2b94](https://github.com/JhonatanMedeiros/homora/commit/f9a2b94467f1a318ec50d4951dc289a7b87288a1))
* move multi-page navigation into the app header ([#279](https://github.com/JhonatanMedeiros/homora/issues/279)) ([65e8b2e](https://github.com/JhonatanMedeiros/homora/commit/65e8b2e8d68bfe3de2c257a126a2123adbb0017c))
* support wide page widgets ([#272](https://github.com/JhonatanMedeiros/homora/issues/272)) ([1f217f5](https://github.com/JhonatanMedeiros/homora/commit/1f217f56efb63c4fe4165146e53dd4fa9f5b07ae))
* **widgets:** add Markdown notes to dashboard pages ([#262](https://github.com/JhonatanMedeiros/homora/issues/262)) ([96fbafc](https://github.com/JhonatanMedeiros/homora/commit/96fbafcbcd9468f3fd734c35119916cbf621120e))


### 📝 Documentation

* clarify pull request title conventions ([#254](https://github.com/JhonatanMedeiros/homora/issues/254)) ([a9ae663](https://github.com/JhonatanMedeiros/homora/commit/a9ae6639ebe6526e6a44086c5afde3d96519997f))
* link widget catalog items to their issues ([#268](https://github.com/JhonatanMedeiros/homora/issues/268)) ([c890da9](https://github.com/JhonatanMedeiros/homora/commit/c890da9cd517bad0e4aaeb7d6a5e6c04545d2f7b))


### 🧰 Improvements

* extract shared shadcn UI package ([#269](https://github.com/JhonatanMedeiros/homora/issues/269)) ([7b0af70](https://github.com/JhonatanMedeiros/homora/commit/7b0af706822862ac636e6ac168ed27c59a755ff5))
* isolate page widget modules ([#270](https://github.com/JhonatanMedeiros/homora/issues/270)) ([d28badc](https://github.com/JhonatanMedeiros/homora/commit/d28badcc65f8697e057982171f184f6364801446))

## [0.3.0](https://github.com/JhonatanMedeiros/homora/compare/v0.2.0...v0.3.0) (2026-11-16)


### 🚀 New features

* move Home health into a header pill and list hosts in the rail ([#251](https://github.com/JhonatanMedeiros/homora/issues/251)) ([dbd194a](https://github.com/JhonatanMedeiros/homora/commit/dbd194a7152cfa5fc7b76dc15bffd4615f5bacbb))


### 🩹 Bug fixes

* override vulnerable build dependencies ([#248](https://github.com/JhonatanMedeiros/homora/issues/248)) ([b4f8399](https://github.com/JhonatanMedeiros/homora/commit/b4f8399f30add388382d94ea40051797e968dbee))

## [0.2.0](https://github.com/JhonatanMedeiros/homora/compare/v0.1.1...v0.2.0) (2026-11-16)


### 🚀 New features

* add the Healthchecks integration ([#243](https://github.com/JhonatanMedeiros/homora/issues/243)) ([25615a5](https://github.com/JhonatanMedeiros/homora/commit/25615a5b247f267c2454f2500de827e382b8807d))


### 📝 Documentation

* describe the published release image as available ([#244](https://github.com/JhonatanMedeiros/homora/issues/244)) ([495734d](https://github.com/JhonatanMedeiros/homora/commit/495734de13c37bf6cbaa15db16c2e1d957b7cf07))

## [0.1.1](https://github.com/JhonatanMedeiros/homora/compare/v0.1.0...v0.1.1) (2026-11-15)


### 📝 Documentation

* add site metadata and link the published documentation ([#234](https://github.com/JhonatanMedeiros/homora/issues/234)) ([7153d77](https://github.com/JhonatanMedeiros/homora/commit/7153d7786f11357e69381359dcf5e2463f18425f))
* improve documentation site design and guides ([#232](https://github.com/JhonatanMedeiros/homora/issues/232)) ([c688f5e](https://github.com/JhonatanMedeiros/homora/commit/c688f5ecdedc13ee7fe9c89b1dd6f97ea81404d9))

## 0.1.0 (2026-11-15)

The first public Homora release brings your services, their health and your homelab tools together in a self-hosted dashboard. Proxmox and AI agents are optional: you can start with a simple collection of service links and add capabilities when you need them.

### 🚀 Highlights

- **A home for your services:** organize cards into groups and pages, find them with the command palette, customize the layout, and use built-in brand icons. See the [dashboard redesign](https://github.com/JhonatanMedeiros/homora/pull/183) ([commit](https://github.com/JhonatanMedeiros/homora/commit/ebd7f31d76e233d7e9e2ff3c7608ed65b86430cc)).
- **Monitoring and alerts:** check service availability, review latency and incident history, schedule maintenance, and send notifications. The notification inbox keeps service events visible in the app. See [notifications](https://github.com/JhonatanMedeiros/homora/pull/200) and [monitoring workflows](https://github.com/JhonatanMedeiros/homora/pull/199).
- **Integrations and widgets:** connect supported services using read-only integrations and display their information on cards or pages. Integration capabilities and live-service validation differ; consult the [integration reference](https://github.com/JhonatanMedeiros/homora/blob/main/docs/integrations.md). See the [integration SDK](https://github.com/JhonatanMedeiros/homora/pull/107).
- **AI assistance with human review:** connect an agent over MCP with scoped tokens, then review its proposals before changes are applied. Agents do not write to external infrastructure. See [MCP transport](https://github.com/JhonatanMedeiros/homora/pull/43) and [proposal review](https://github.com/JhonatanMedeiros/homora/pull/218) ([commit](https://github.com/JhonatanMedeiros/homora/commit/c22fcc4342a5e2d89207f469e8747e02dd3e2bd6)).
- **Docker discovery:** review suggested service cards from container labels, including sources on trusted remote hosts. Discovery is optional and does not create cards without confirmation. See [remote discovery](https://github.com/JhonatanMedeiros/homora/pull/71) and [suggestion review](https://github.com/JhonatanMedeiros/homora/pull/225).
- **A single application image:** run the web interface and backend together; the remote Docker discovery agent remains a separate optional image. See [single-image distribution](https://github.com/JhonatanMedeiros/homora/pull/229) ([commit](https://github.com/JhonatanMedeiros/homora/commit/8b9bd1b6342407d877a87ae6c094f76a6f1b76c7)).

### 🔐 Account and security

The administrator account supports optional authenticator-based two-step verification and passkeys. Credentials for integrations are encrypted at rest, and access to private network destinations requires explicit authorization. See [two-step verification](https://github.com/JhonatanMedeiros/homora/pull/152) and [passkeys](https://github.com/JhonatanMedeiros/homora/pull/155).

Homora is in early development and intended for local access. Direct public internet exposure is not supported. Read the [deployment guide](https://github.com/JhonatanMedeiros/homora/blob/main/docs/user-guide/deployment.md) before enabling access from other devices.

### 📦 Getting started

After the release images are available, start Homora with Docker:

```bash
docker run -d --name homora --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v homora-data:/app/data \
  ghcr.io/jhonatanmedeiros/homora:0.1.0
```

Open `http://localhost:8080` on the same machine and create the administrator account. The named volume holds the database and its keys. Protect and back up the volume; see [backup and restore](https://github.com/JhonatanMedeiros/homora/blob/main/docs/user-guide/import-export-backup.md) and [getting started](https://github.com/JhonatanMedeiros/homora/blob/main/docs/user-guide/getting-started.md).

### 📝 Documentation and community

The repository includes user guides, integration references, contribution instructions and the source for a documentation site. The site uses English by default and includes Portuguese guides for the main workflows. See the [documentation and release work](https://github.com/JhonatanMedeiros/homora/pull/230).

### ↗️ Upgrading from a development installation

Back up the database and its associated keys before upgrading. Existing installations using the older two-container Compose setup should follow the migration steps in the [deployment guide](https://github.com/JhonatanMedeiros/homora/blob/main/docs/user-guide/deployment.md#upgrade); migration from an existing installation has not yet been validated. There is no automatic downgrade.

This initial release summarizes the current product rather than listing every historical change. For the full history, see the [commit history](https://github.com/JhonatanMedeiros/homora/commits/v0.1.0/).
