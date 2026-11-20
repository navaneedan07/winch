# WINCH iOS integration boundary

`WINCHKit` is a Swift Package source scaffold for an issuer-owned backend integration. It provides typed signal identifiers, explicit unknown/unsupported evidence, and a small HTTPS decision client.

Important: do **not** embed a partner bearer key in an iOS app. The sample client belongs in a bank-owned backend or a protected integration layer. An iOS host forwards an authenticated, tokenized payment attempt to that backend; it does not send an app-shipped WINCH secret. iOS does not provide ordinary third-party apps with a general cellular-call state/audio API, so S01/S02 and all unsupported evidence remain unknown unless the bank has another approved source. This package has not been built on macOS/Xcode and is not an App Store-ready SDK.
