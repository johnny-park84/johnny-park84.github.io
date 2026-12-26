package com.johnnypark.rewardgacha;

import android.view.WindowManager;

import androidx.browser.trusted.TrustedWebActivityDisplayMode;

/* 아래 뒤로가기, 홈 버튼줄이 올라와도 화면이 줄어들지 않게:
   버튼줄을 화면 위에 잠깐 겹쳐 보였다가 저절로 숨는 방식(sticky immersive)으로 띄움 */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    @Override
    protected TrustedWebActivityDisplayMode getDisplayMode() {
        return new TrustedWebActivityDisplayMode.ImmersiveMode(
                true, WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES);
    }
}
