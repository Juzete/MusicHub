package com.juzetemusichub

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.juzetemusichub.albumcover.AlbumCoverPickerPackage
import com.juzetemusichub.audio.AudioImportPackage
import com.juzetemusichub.capture.WebCapturePackage
import com.juzetemusichub.link.CookieHarvesterPackage
import com.juzetemusichub.link.LinkImportPackage
import com.juzetemusichub.playback.PlayerPackage
import com.juzetemusichub.share.SharePackage

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(AlbumCoverPickerPackage())
          add(AudioImportPackage())
          add(PlayerPackage())
          add(SharePackage())
          add(LinkImportPackage())
          add(CookieHarvesterPackage())
          add(WebCapturePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
