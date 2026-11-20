param([string]$Sdk="$env:USERPROFILE/AppData/Local/Android/Sdk", [string]$Jdk='C:/Program Files/Java/jdk-24')
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
$build=Join-Path $PSScriptRoot 'build'
$release=Join-Path $root 'showcase'
$bt=Join-Path $Sdk 'build-tools/36.0.0'
$platform=Join-Path $Sdk 'platforms/android-36/android.jar'
$env:JAVA_HOME=$Jdk
$env:Path="$Jdk/bin;$env:Path"
function Run([string]$tool,[string[]]$arguments){ & $tool @arguments; if ($LASTEXITCODE -ne 0){throw "$tool failed ($LASTEXITCODE)"} }
foreach($folder in @($build,"$build/classes","$build/dex","$build/sdk-classes","$build/aar/assets",$release)){New-Item -ItemType Directory -Force $folder | Out-Null}
Run "$Jdk/bin/javac.exe" @('--release','8','-classpath',$platform,'-d',"$build/sdk-classes","$PSScriptRoot/sdk/WinchSignals.java")
Run "$Jdk/bin/jar.exe" @('cf',"$build/aar/classes.jar",'-C',"$build/sdk-classes",'.')
Copy-Item "$PSScriptRoot/sdk/AndroidManifest.xml" "$build/aar/AndroidManifest.xml"
Copy-Item "$PSScriptRoot/sdk/Consumer-rules.pro" "$build/aar/proguard.txt"
Copy-Item "$root/banking/dist/winch.js" "$build/aar/assets/winch.js"
Run "$Jdk/bin/jar.exe" @('cf',"$build/winch-sdk-1.0.aar",'-C',"$build/aar",'.')
Run "$bt/aapt2.exe" @('compile','--dir',"$PSScriptRoot/res",'-o',"$build/resources.zip")
Run "$bt/aapt2.exe" @('link','-I',$platform,'--manifest',"$PSScriptRoot/AndroidManifest.xml",'-A',"$root/banking/dist",'-o',"$build/unsigned.apk","$build/resources.zip")
& "$PSScriptRoot/voice/build.ps1" -Sdk $Sdk -Jdk $Jdk -Build $build
Run "$Jdk/bin/javac.exe" (@('-encoding','UTF-8','--release','8','-classpath',"$platform;$build/aar/classes.jar",'-d',"$build/classes") + @(Get-ChildItem -LiteralPath "$PSScriptRoot/src" -Filter '*.java' | ForEach-Object FullName))
Run "$Jdk/bin/jar.exe" @('cf',"$build/classes.jar",'-C',"$build/classes",'.')
Run "$bt/d8.bat" @('--lib',$platform,'--min-api','26','--output',"$build/dex","$build/classes.jar","$build/aar/classes.jar")
Run "$Jdk/bin/jar.exe" @('uf',"$build/unsigned.apk",'-C',"$build/dex",'classes.dex')
Run "$bt/zipalign.exe" @('-f','4',"$build/unsigned.apk","$build/aligned.apk")
if(!(Test-Path "$build/demo.jks")){Run "$Jdk/bin/keytool.exe" @('-genkeypair','-keystore',"$build/demo.jks",'-alias','demo','-storepass','android','-keypass','android','-keyalg','RSA','-validity','3650','-dname','CN=WINCH Buildathon Demo')}
Run "$bt/apksigner.bat" @('sign','--ks',"$build/demo.jks",'--ks-pass','pass:android','--out',"$release/Aster-Bank-Demo.apk","$build/aligned.apk")
Run "$bt/apksigner.bat" @('verify','--verbose',"$release/Aster-Bank-Demo.apk")

