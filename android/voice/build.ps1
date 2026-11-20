param([string]$Sdk,[string]$Jdk,[string]$Build)
$ErrorActionPreference='Stop'
$runtime="$Build/voice-runtime"
$pkg="$Build/voice-package"
foreach($folder in @($runtime,"$pkg/assets/voice","$pkg/lib/arm64-v8a")){New-Item -ItemType Directory -Force $folder | Out-Null}
function FetchVerified([string]$url,[string]$file,[string]$expected){
    if(!(Test-Path -LiteralPath $file)){ & curl.exe -fLsS $url -o "$file.partial"; if($LASTEXITCODE -ne 0){throw "Download failed for $file"}
        if((Get-FileHash -LiteralPath "$file.partial").Hash -ne $expected){throw "Checksum mismatch for $file"}
        Move-Item -LiteralPath "$file.partial" -Destination $file -Force
    }
    if((Get-FileHash -LiteralPath $file).Hash -ne $expected){throw "Checksum mismatch for $file"}
}
FetchVerified 'https://codeload.github.com/ggml-org/whisper.cpp/zip/refs/tags/v1.7.6' "$runtime/whisper.zip" '8C579F4468FC23DDD64092CA9D8F3933D831A358AE9B7FCC09B43D9496A020C5'
if(!(Test-Path "$runtime/whisper.cpp-1.7.6/CMakeLists.txt")){Expand-Archive -LiteralPath "$runtime/whisper.zip" -DestinationPath $runtime}
FetchVerified 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin' "$runtime/ggml-tiny.bin" 'be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21'
$cm="$Sdk/cmake/3.22.1/bin/cmake.exe"
& $cm -S $PSScriptRoot -B "$Build/voice-native" -G Ninja "-DCMAKE_MAKE_PROGRAM=$Sdk/cmake/3.22.1/bin/ninja.exe" "-DCMAKE_TOOLCHAIN_FILE=$Sdk/ndk/27.1.12297006/build/cmake/android.toolchain.cmake" "-DWHISPER_DIR=$runtime/whisper.cpp-1.7.6" -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-26 -DANDROID_STL=c++_static -DCMAKE_BUILD_TYPE=Release
if($LASTEXITCODE -ne 0){throw 'Mobile speech configuration failed'}
& $cm --build "$Build/voice-native" --target winchvoice --parallel 4
if($LASTEXITCODE -ne 0){throw 'Mobile speech compilation failed'}
Copy-Item "$Build/voice-native/libwinchvoice.so" "$pkg/lib/arm64-v8a"
Copy-Item "$runtime/ggml-tiny.bin" "$pkg/assets/voice/model.bin"
Copy-Item "$runtime/whisper.cpp-1.7.6/LICENSE" "$pkg/assets/voice/WHISPER-LICENSE.txt"
Copy-Item "$PSScriptRoot/payment-language.json" "$pkg/assets/voice"
Copy-Item "$PSScriptRoot/*.pcm" "$pkg/assets/voice"
& "$Jdk/bin/jar.exe" uf "$Build/unsigned.apk" -C $pkg assets -C $pkg lib
if($LASTEXITCODE -ne 0){throw 'Mobile speech packaging failed'}
