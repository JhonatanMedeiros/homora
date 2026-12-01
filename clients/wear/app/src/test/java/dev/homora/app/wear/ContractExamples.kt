package dev.homora.app.wear

import java.io.File

/** The server and phone tests read the same files. */
fun contract(name: String): String = File(System.getProperty("homora.contract"), name).readText()
