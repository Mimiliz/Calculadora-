plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "br.com.mimiliz.calculadora"
    compileSdk = 35

    defaultConfig {
        applicationId = "br.com.mimiliz.calculadora"
        minSdk = 29
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    // o app usa os mesmos arquivos do site (pasta docs)
    sourceSets {
        getByName("main") {
            assets.srcDirs("../docs")
        }
    }

    signingConfigs {
        // chave fixa: permite instalar versões novas por cima das antigas
        create("fixa") {
            storeFile = file("calc.keystore")
            storePassword = "calculadora"
            keyAlias = "calc"
            keyPassword = "calculadora"
        }
    }

    buildTypes {
        getByName("debug") { signingConfig = signingConfigs.getByName("fixa") }
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("fixa")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
