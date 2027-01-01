import Foundation
import Security

final class PinnedHTTP: NSObject, URLSessionDelegate {
    static let shared = PinnedHTTP()
    private let pinnedCertBase64 = "MIIEEjCCAnqgAwIBAgIUKpHUHd953zRkgoMLn4iJWMiliKwwDQYJKoZIhvcNAQELBQAwGTEXMBUGA1UEAwwOMTAzLjIzNi45MS4xNzAwHhcNMjYxMjI0MDEwMjM1WhcNMjgxMjIyMDEwMjM1WjAZMRcwFQYDVQQDDA4xMDMuMjM2LjkxLjE3MDCCAaIwDQYJKoZIhvcNAQEBBQADggGPADCCAYoCggGBAKbg2ZCjCOuhSKBXOLedRKn8onmn6vaZaI0bC20QT4JZxy62i5rrFU+SIpCGF2CjJRNulYYf+smwhkReq4ToNRwwpjOxZNqqftM0tXJocyxcBbGAAD/8sinpcJqE3B3R07IgGFB7GeTs2UUKFaj8P5VRwXsNei3P0WxUgDQURQlgTsr8WAij6zThMXZiQdSCY6TY6UIwZeQpzCc7NS4uHXrgnaUKaYcA2/DDvXPeaKEKmB1BQrtGDqXSqmfEmJ6RuICHE2ZW5vOE/EBMQCXipDOyIH6q3+k+SSYO0RuXnr4/8B68qkHgXot/Ri7A8lm7Yjw5eWjalUt7Hc/x3P9qseE3pOhsqIK7QI5OPf52crdzGlaM49984Mbb0/cBh8jwK6Z8pETtj6fgue+cLs3dSVcLn7WUZWD4taXadOXLxA+UB12/zF3ohD5pEjgaQO04lrxdqsL5dlE+/wgBgDqkRoC++T0s/kPt1kc+I/dB68X1/p5pc541cEIy5RmtpeCUTQIDAQABo1IwUDAMBgNVHRMBAf8EAjAAMBsGA1UdEQQUMBKHBGfsW6qHBH8AAAGHBGfsYckwDgYDVR0PAQH/BAQDAgWgMBMGA1UdJQQMMAoGCCsGAQUFBwMBMA0GCSqGSIb3DQEBCwUAA4IBgQBPZLB8Bl7ecrtwWK71RMq5B/FtyGohCiKXxcv9a8UskOAIquJI12V1zzN0ltEeEUXvPcTT6Yezfrxd1lRDBSNlzI9iFlk786Ct0Id5bks2iBntFbcfStkFaQbK7WzXfjZsJhAqn/69OXAs0lXUZw1D13dFsR1jXXj++ia//1DxgjD9n7V24yB49FKd+4LUKfmRIjtXwMgUMwFtUCiBzGPJ1qHXKyyeHr7+r87v/XZ21BBo8J7o6V5SlFM/W6KysSnQNepU+2OMykUNvIziBTC1XwNHX3V3xmcYxG7Z15mp+2Rgyw09HPbZRgVKljiLUmArzRI/o6BLItcEY9t5q7yo+14e26170/4mZhhlPnwMXHnvubqW+FmTkyqbxIfJhE7vYRCis8hZAE86+B0C2rDUiDOmNAEb0AFgCMKnxa4NxEoKHymFbvCHU8Ajb65z2Ogw7Bud3rAf1wkr0KOrIRFXYBPUNcX/COdqvOGjSOWeKrQjnaJP5mgqrZgJd/enTRg="
    private let serverHost = "103.236.91.170"
    private let serverPort = 18088

    private lazy var session: URLSession = {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 25
        cfg.timeoutIntervalForResource = 40
        cfg.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        return URLSession(configuration: cfg, delegate: self, delegateQueue: nil)
    }()

    func post(path: String, body: String, headers: [String: String], completion: @escaping (Int, String) -> Void) {
        guard let url = URL(string: "https://\(serverHost):\(serverPort)\(path)") else {
            completion(0, "")
            return
        }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.httpBody = body.data(using: .utf8)
        req.setValue("application/json; charset=utf-8", forHTTPHeaderField: "Content-Type")
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        req.setValue("identity", forHTTPHeaderField: "Accept-Encoding")
        req.setValue("close", forHTTPHeaderField: "Connection")
        req.setValue("CommandHelperAndroid/unknown", forHTTPHeaderField: "User-Agent")
        for (k, v) in headers {
            req.setValue(v, forHTTPHeaderField: k)
        }
        session.dataTask(with: req) { data, response, _ in
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            let text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            completion(status, text)
        }.resume()
    }

    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust else {
            completionHandler(.performDefaultHandling, nil)
            return
        }
        var ok = false
        if let pinned = Data(base64Encoded: pinnedCertBase64),
           let certs = SecTrustCopyCertificateChain(trust) as? [SecCertificate],
           let leaf = certs.first {
            let der = SecCertificateCopyData(leaf) as Data
            ok = (der == pinned)
        }
        if ok {
            completionHandler(.useCredential, URLCredential(trust: trust))
        } else {
            completionHandler(.cancelAuthenticationChallenge, nil)
        }
    }
}
