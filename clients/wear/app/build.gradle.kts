plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "dev.homora.app.wear"
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        // Same id and signing key as the phone app, so the phone can share its connection.
        applicationId = "dev.homora.app"
        minSdk = 30
        targetSdk = 36
        // A release build takes its version from the release.
        versionCode = System.getenv("HOMORA_VERSION_CODE")?.toIntOrNull() ?: 1
        versionName = System.getenv("HOMORA_VERSION")?.ifEmpty { null } ?: "0.1.0"
    }

    signingConfigs {
        // Without HOMORA_KEYSTORE both apps use the debug keystore of the Android tools.
        getByName("debug") {
            val keystore = System.getenv("HOMORA_KEYSTORE")
            if (keystore != null) {
                storeFile = file(keystore)
                storePassword = System.getenv("HOMORA_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("HOMORA_KEY_ALIAS")
                keyPassword = System.getenv("HOMORA_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("debug")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// The unit tests read the contract examples that the server and phone tests also read.
val contractExamples = rootProject.layout.projectDirectory.dir("../../packages/device-contract/fixtures")
tasks.withType<Test>().configureEach {
    inputs.dir(contractExamples)
    systemProperty("homora.contract", contractExamples.asFile.absolutePath)
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.11.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.wear.compose:compose-foundation:1.7.2")
    implementation("androidx.wear.compose:compose-material3:1.7.2")
    implementation("androidx.wear:wear-input:1.2.0")
    implementation("androidx.wear:wear-remote-interactions:1.2.0")
    implementation("androidx.wear.tiles:tiles:1.6.2")
    implementation("androidx.wear.protolayout:protolayout:1.4.2")
    implementation("androidx.wear.watchface:watchface-complications-data-source-ktx:1.3.0")
    implementation("androidx.concurrent:concurrent-futures:1.3.0")
    implementation("com.google.android.gms:play-services-wearable:20.0.1")

    testImplementation("junit:junit:4.13.2")
    // The unit tests run on the JVM, where Android's own org.json is only a stub.
    testImplementation("org.json:json:20250517")
}
