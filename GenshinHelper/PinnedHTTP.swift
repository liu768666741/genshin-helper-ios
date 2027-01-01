import Foundation
import Security

final class PinnedHTTP: NSObject, URLSessionTaskDelegate {
    static let shared = PinnedHTTP()
    private var pins: [Int: Data] = [:]
    private let lock = NSLock()

    private lazy var session: URLSession = {
        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 25
        cfg.timeoutIntervalForResource = 40
        cfg.requestCachePolicy = .reloadIgnoringLocalAndRemoteCacheData
        return URLSession(configuration: cfg, delegate: self, delegateQueue: nil)
    }()

    func post(host: String, port: Int, certBase64: String, path: String, body: String, headers: [String: String], completion: @escaping (Int, String) -> Void) {
        guard port > 0, port < 65536,
              let cert = Data(base64Encoded: certBase64),
              let url = URL(string: "https://\(host):\(port)\(path)") else {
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
        let task = session.dataTask(with: req) { data, response, _ in
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            let text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            completion(status, text)
        }
        lock.lock()
        pins[task.taskIdentifier] = cert
        lock.unlock()
        task.resume()
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        guard challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let trust = challenge.protectionSpace.serverTrust else {
            completionHandler(.performDefaultHandling, nil)
            return
        }
        lock.lock()
        let pinned = pins[task.taskIdentifier]
        lock.unlock()
        var ok = false
        if let pinned = pinned,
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

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        lock.lock()
        pins.removeValue(forKey: task.taskIdentifier)
        lock.unlock()
    }

    func urlSession(_ session: URLSession, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        completionHandler(.performDefaultHandling, nil)
    }
}
