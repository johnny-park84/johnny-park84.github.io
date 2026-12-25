plugins {
    id("com.android.application")
}

android {
    namespace = "com.johnnypark.rewardgacha"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.johnnypark.rewardgacha"
        minSdk = 26
        targetSdk = 36
        // GitHub 빌드 번호 = 앱 버전
        val buildNo = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionCode = buildNo
        versionName = "build-$buildNo"
    }

    // GitHub Actions 비밀값(SIGNING_KEYSTORE_BASE64 등)이 있을 때만 고정 열쇠로 서명
    val keystorePath = System.getenv("SIGNING_KEYSTORE_PATH")
    signingConfigs {
        if (keystorePath != null) {
            create("fixed") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("SIGNING_STORE_PASSWORD")
                keyAlias = System.getenv("SIGNING_KEY_ALIAS")
                keyPassword = System.getenv("SIGNING_STORE_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (keystorePath != null) signingConfig = signingConfigs.getByName("fixed")
        }
        getByName("debug") {
            if (keystorePath != null) signingConfig = signingConfigs.getByName("fixed")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // 웹 앱을 크롬으로 전체 화면에 띄워 주는 구글 라이브러리 (블루투스 라벨 인쇄도 크롬이 처리)
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
