import UIKit
import WebKit

final class WebViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private var webView: WKWebView!
    private var server: LocalServer?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        let root = (Bundle.main.resourceURL ?? Bundle.main.bundleURL).appendingPathComponent("webroot", isDirectory: true)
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
            wv.backgroundColor = .black
            wv.isOpaque = false
            view.addSubview(wv)
            NSLayoutConstraint.activate([
                wv.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                wv.trailingAnchor.constraint(equalTo: view.trailingAnchor),
                wv.topAnchor.constraint(equalTo: view.topAnchor),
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
            if !path.hasPrefix("/player-command/v1/") {
                respondJS(id: id, status: 0, body: "")
                return
            }
            PinnedHTTP.shared.post(path: path, body: reqBody, headers: headers) { [weak self] status, text in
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
        }
    }

    private func respondJS(id: String, status: Int, body: String) {
        guard let wv = webView else { return }
        let args: [Any] = [id, status, body]
        guard let data = try? JSONSerialization.data(withJSONObject: args),
              let json = String(data: data, encoding: .utf8) else { return }
        let js = "window.__nativeHttpResponse && window.__nativeHttpResponse.apply(null, \(json));"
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
