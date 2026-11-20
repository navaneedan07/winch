import Foundation

public enum SignalID: String, CaseIterable, Codable, Sendable {
    case callAtSubmit = "S01", callAtEntry = "S02", hostCapture = "S03"
    case reportedCaller = "S04", newBeneficiary = "S05", unusualAmount = "S06"
    case attemptVelocity = "S07", deviceRegistration = "S08", securityChange = "S09"
    case relatedOTP = "S10", behaviouralDeviation = "S11", riskySequence = "S12"
    case deviceOrSIMEvent = "S13"
}

public enum EvidenceQuality: String, Codable, Sendable { case observed, unavailable, unsupported }

/// A typed, privacy-minimal snapshot. iOS does not expose ordinary cellular-call audio or
/// a general active-call state to third-party apps; unsupported phone signals remain unknown.
public struct SignalObservation: Codable, Sendable {
    public let id: SignalID
    public let match: Bool?
    public let source: String
    public let observedAt: Int64?
    public let quality: EvidenceQuality

    public init(id: SignalID, match: Bool?, source: String, observedAt: Int64?, quality: EvidenceQuality) {
        self.id = id; self.match = match; self.source = source; self.observedAt = observedAt; self.quality = quality
    }
    public static func unknown(_ id: SignalID, source: String = "Not available on this host") -> SignalObservation {
        SignalObservation(id: id, match: nil, source: source, observedAt: nil, quality: .unsupported)
    }
}

public struct PaymentAttempt: Encodable, Sendable {
    public let attempt, account, device, payee, rail: String
    public let paise: Int64
    public let hour: Int

    public init(attempt: String, account: String, device: String, payee: String, rail: String, paise: Int64, hour: Int) {
        self.attempt = attempt; self.account = account; self.device = device
        self.payee = payee; self.rail = rail; self.paise = paise; self.hour = hour
    }
}

public struct Decision: Decodable, Sendable {
    public let attempt: String
    public let score: Int
    public let policy: String
    public let policyVersion: String?
}

public enum WINCHError: Error { case invalidConfiguration, invalidEndpoint, http(Int), malformedResponse }

/// HTTPS client for an issuer/PSP server component. Do not embed API keys in an iOS app.
public final class WINCHClient: Sendable {
    private let baseURL: URL
    private let apiKey: String
    private let session: URLSession

    public init(baseURL: URL, serverSideAPIKey: String, session: URLSession = .shared) throws {
        guard baseURL.scheme == "https" || (baseURL.scheme == "http" && ["localhost", "127.0.0.1"].contains(baseURL.host ?? "")),
              serverSideAPIKey.count >= 24 else { throw WINCHError.invalidConfiguration }
        self.baseURL = baseURL; self.apiKey = serverSideAPIKey; self.session = session
    }

    public func decide(_ payment: PaymentAttempt) async throws -> Decision {
        let endpoint = baseURL.appendingPathComponent("v1/decisions")
        var request = URLRequest(url: endpoint, timeoutInterval: 2)
        request.httpMethod = "POST"
        request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(payment)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw WINCHError.malformedResponse }
        guard (200..<300).contains(http.statusCode) else { throw WINCHError.http(http.statusCode) }
        do { return try JSONDecoder().decode(Decision.self, from: data) }
        catch { throw WINCHError.malformedResponse }
    }
}
