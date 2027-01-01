import UIKit
import WebKit

final class WebViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
    private var server: LocalServer?
    private var webroot: URL?

    private let background = UIColor(red: 8.0 / 255.0, green: 12.0 / 255.0, blue: 24.0 / 255.0, alpha: 1.0)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = background
        let root = (Bundle.main.resourceURL ?? Bundle.main.bundleURL).appendingPathComponent("webroot", isDirectory: true)
        webroot = root
        do {
            let s = LocalServer(root: root)
            let port = try s.start()
            server = s

            let config = WKWebViewConfiguration()
            config.websiteDataStore = .default()
            let ucc = WKUserContentController()
            ucc.add(self, name: "nativeBridge")
            let shimURL = root.appendingPathComponent("bridge-shim.js")
            if let src = try? String(contentsOf: shimURL, encoding: .utf8) {
                ucc.addUserScript(WKUserScript(source: src, injectionTime: .atDocumentStart, forMainFrameOnly: false))
            }
            config.userContentController = ucc
            config.preferences.javaScriptCanOpenWindowsAutomatically = false

            let wv = WKWebView(frame: .zero, configuration: config)
            wv.translatesAutoresizingMaskIntoConstraints = false
            wv.navigationDelegate = self
            wv.allowsBackForwardNavigationGestures = false
            wv.allowsLinkPreview = false
            wv.scrollView.bounces = false
            wv.backgroundColor = background
            wv.isOpaque = false
            view.addSubview(wv)
            // Keep the web content below the status bar / Dynamic Island, while still
            // letting the page draw to the bottom edge and use env(safe-area-inset-bottom).
            NSLayoutConstraint.activate([
                wv.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                wv.trailingAnchor.constraint(equalTo: view.trailingAnchor),
                wv.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
                wv.bottomAnchor.constraint(equalTo: view.bottomAnchor)
            ])
            webView = wv
            if let url = URL(string: "http://127.0.0.1:\(port)/entrance.html") {
                wv.load(URLRequest(url: url))
            }
        } catch {
            let label = UILabel()
            label.text = "启动失败：\(error.localizedDescription)"
            label.textColor = .white
            label.numberOfLines = 0
            label.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(label)
            NSLayoutConstraint.activate([
                label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
                label.centerYAnchor.constraint(equalTo: view.centerYAnchor),
                label.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 20),
                label.trailingAnchor.constraint(lessThanOrEqualTo: view.trailingAnchor, constant: -20)
            ])
        }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "nativeBridge",
              let body = message.body as? [String: Any],
              let type = body["type"] as? String else { return }
        if type == "http" {
            let id = body["id"] as? String ?? ""
            let path = body["path"] as? String ?? ""
            let reqBody = body["body"] as? String ?? ""
            let headers = body["headers"] as? [String: String] ?? [:]
            let serverDict = body["server"] as? [String: Any] ?? [:]
            let host = serverDict["host"] as? String ?? ""
            let port = (serverDict["port"] as? NSNumber)?.intValue ?? 0
            let cert = serverDict["cert"] as? String ?? ""
            if !path.hasPrefix("/player-command/v1/") || host.isEmpty || port <= 0 || port > 65535 || cert.isEmpty {
                respondJS(id: id, status: 0, body: "")
                return
            }
            PinnedHTTP.shared.post(host: host, port: port, certBase64: cert, path: path, body: reqBody, headers: headers) { [weak self] status, text in
                DispatchQueue.main.async {
                    self?.respondJS(id: id, status: status, body: text)
                }
            }
        } else if type == "saveFile" {
            let name = body["name"] as? String ?? "export.txt"
            let content = body["content"] as? String ?? ""
            DispatchQueue.main.async {
                self.presentShare(name: name, content: content)
            }
        } else if type == "copy" {
            let text = body["text"] as? String ?? ""
            DispatchQueue.main.async {
                UIPasteboard.general.string = text
            }
        } else if type == "readClipboard" {
            let id = body["id"] as? String ?? ""
            DispatchQueue.main.async {
                let text = UIPasteboard.general.string ?? ""
                self.respondClipboardJS(id: id, text: text)
            }
        } else if type == "readResource" {
            let id = body["id"] as? String ?? ""
            let path = body["path"] as? String ?? ""
            readResource(id: id, path: path)
        }
    }

    /// Reads a bundled resource for the JS fetch fallback. The file is split into
    /// base64 chunks (each a multiple of 4 characters) so very large data files
    /// can be handed to JavaScript without hitting evaluateJavaScript size limits.
    private func readResource(id: String, path: String) {
        guard let root = webroot else {
            respond(function: "__aphResourceFail", args: [id])
            return
        }
        let rootPath = root.standardizedFileURL.path
        let rel = path.hasPrefix("/") ? String(path.dropFirst()) : path
        let fileURL = root.appendingPathComponent(rel).standardizedFileURL
        guard !rel.isEmpty,
              fileURL.path.hasPrefix(rootPath),
              !fileURL.hasDirectoryPath,
              FileManager.default.fileExists(atPath: fileURL.path),
              let data = try? Data(contentsOf: fileURL) else {
            respond(function: "__aphResourceFail", args: [id])
            return
        }
        let encoded = data.base64EncodedString() as NSString
        let total = encoded.length
        let chunkSize = 393216
        var offset = 0
        while offset < total {
            let length = min(chunkSize, total - offset)
            let chunk = encoded.substring(with: NSRange(location: offset, length: length))
            respond(function: "__aphResourceChunk", args: [id, chunk])
            offset += length
        }
        respond(function: "__aphResourceChunk", args: [id, ""])
    }

    private func respondJS(id: String, status: Int, body: String) {
        respond(function: "__nativeHttpResponse", args: [id, status, body])
    }

    private func respondClipboardJS(id: String, text: String) {
        respond(function: "__nativeClipboardResponse", args: [id, text])
    }

    private func respond(function name: String, args: [Any]) {
        guard let wv = webView else { return }
        guard let data = try? JSONSerialization.data(withJSONObject: args),
              let json = String(data: data, encoding: .utf8) else { return }
        let js = "window.\(name) && window.\(name).apply(null, \(json));"
        wv.evaluateJavaScript(js, completionHandler: nil)
    }

    private func presentShare(name: String, content: String) {
        let safe = name.replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "\\", with: "_")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(safe.isEmpty ? "export.txt" : safe)
        do {
            try content.data(using: .utf8)?.write(to: url)
        } catch {
            return
        }
        let av = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = av.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(av, animated: true)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        print("WebView provisional failure: \(error)")
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        print("WebView failure: \(error)")
    }
}
