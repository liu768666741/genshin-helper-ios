import Foundation
import Network

final class LocalServer {
    private let root: URL
    private let listenerQueue = DispatchQueue(label: "aph.local.listener")
    private var listener: NWListener?
    private(set) var port: UInt16 = 0

    init(root: URL) {
        self.root = root
    }

    func start() throws -> UInt16 {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        // Fixed port: the WKWebView origin (and therefore localStorage state/keys) must stay stable across launches.
        let fixedPort = NWEndpoint.Port(rawValue: 18089)!
        let l = try NWListener(using: params, on: fixedPort)
        let sem = DispatchSemaphore(value: 0)
        var readyPort: UInt16 = 0
        l.stateUpdateHandler = { state in
            switch state {
            case .ready:
                readyPort = l.port?.rawValue ?? 0
                sem.signal()
            case .failed(let error):
                print("LocalServer failed: \(error)")
                sem.signal()
            default:
                break
            }
        }
        l.newConnectionHandler = { [weak self] conn in
            self?.accept(conn)
        }
        l.start(queue: listenerQueue)
        _ = sem.wait(timeout: .now() + 5)
        guard readyPort != 0 else {
            throw NSError(domain: "LocalServer", code: 1, userInfo: [NSLocalizedDescriptionKey: "Could not start local server"])
        }
        self.listener = l
        self.port = readyPort
        return readyPort
    }

    private func accept(_ conn: NWConnection) {
        // Each connection gets its own serial queue so a slow/large response on
        // one request never blocks the listener or other concurrent requests.
        let q = DispatchQueue(label: "aph.local.connection")
        conn.start(queue: q)
        receive(conn, buffer: Data())
    }

    private func receive(_ conn: NWConnection, buffer: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            var buf = buffer
            if let d = data { buf.append(d) }
            if let r = buf.range(of: Data("\r\n\r\n".utf8)) {
                let head = String(data: buf.subdata(in: 0..<r.lowerBound), encoding: .utf8) ?? ""
                self?.respond(conn, head: head)
            } else if isComplete || error != nil || buf.count > 65536 {
                conn.cancel()
            } else {
                self?.receive(conn, buffer: buf)
            }
        }
    }

    private func respond(_ conn: NWConnection, head: String) {
        let first = head.components(separatedBy: "\r\n").first ?? ""
        let parts = first.components(separatedBy: " ")
        var path = parts.count >= 2 ? parts[1] : "/"
        if let q = path.firstIndex(of: "?") { path = String(path[..<q]) }
        if path == "/" { path = "/entrance.html" }
        let decoded = path.removingPercentEncoding ?? path
        let rel = decoded.hasPrefix("/") ? String(decoded.dropFirst()) : decoded
        let fileURL = root.appendingPathComponent(rel).standardizedFileURL
        let rootPath = root.standardizedFileURL.path
        var status = "200 OK"
        var body = Data()
        var mime = "application/octet-stream"
        if rel.isEmpty || !fileURL.path.hasPrefix(rootPath) || !FileManager.default.fileExists(atPath: fileURL.path) || fileURL.hasDirectoryPath {
            status = "404 Not Found"
            body = Data("Not Found".utf8)
            mime = "text/plain; charset=utf-8"
        } else {
            do {
                body = try Data(contentsOf: fileURL)
                mime = Self.mimeType(for: fileURL.pathExtension)
            } catch {
                status = "500 Internal Server Error"
                body = Data("Error".utf8)
                mime = "text/plain; charset=utf-8"
            }
        }
        var header = "HTTP/1.1 \(status)\r\n"
        header += "Content-Type: \(mime)\r\n"
        header += "Content-Length: \(body.count)\r\n"
        header += "Access-Control-Allow-Origin: *\r\n"
        header += "Cache-Control: no-store\r\n"
        header += "Connection: close\r\n\r\n"
        var out = Data(header.utf8)
        out.append(body)
        // Mark this as the final message so TCP sends a clean FIN after the
        // body. Cancel only once that has been handed to the network stack;
        // otherwise WebKit can see a reset before it has read the response.
        conn.send(content: out, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in conn.cancel() })
    }

    private static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "map": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
