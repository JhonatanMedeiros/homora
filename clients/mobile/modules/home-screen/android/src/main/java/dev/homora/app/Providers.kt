package dev.homora.app

import expo.modules.homescreen.HomoraWidgetProvider
import expo.modules.homescreen.Kind

// These class names identify the widgets people placed: see `Widgets.providers`.
class HomoraServicesProvider : HomoraWidgetProvider(Kind.SERVICES)

class HomoraSummaryProvider : HomoraWidgetProvider(Kind.SUMMARY)

class HomoraCompactProvider : HomoraWidgetProvider(Kind.COMPACT)

class HomoraSingleServiceProvider : HomoraWidgetProvider(Kind.SINGLE)

class HomoraNetworkProvider : HomoraWidgetProvider(Kind.NETWORK)
