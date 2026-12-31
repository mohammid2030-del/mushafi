import Photos
import UIKit

/// «استديو مصحفي» on iPhone and iPad: keeps the works in the app's own storage, makes films (StudioRenderer) and hands a work
/// to the share sheet or to Photos when its owner asks. Nothing is uploaded.
final class StudioExport {
    static let shared = StudioExport()
    var emit: ((String, String) -> Void)? { HajjNative.shared.emit }
    private var presenter: WebShellViewController? { HajjNative.shared.presenter }
    private let queue = DispatchQueue(label: "mushafi.studio", qos: .userInitiated)
    private var current: StudioRenderer?

    private func state(_ id: String, _ more: String) { DispatchQueue.main.async { self.emit?("onStudio", "{\"id\":\"\(Self.good(id) ? id : "")\",\(more)}") } }
    private static func good(_ id: String) -> Bool { id.range(of: "^st[a-z0-9]{4,16}$", options: .regularExpression) != nil }
    private func dir() throws -> URL {
        var d = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("studio", isDirectory: true)
        try FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        var v = URLResourceValues(); v.isExcludedFromBackup = true; try? d.setResourceValues(v)
        return d
    }
    private func find(_ id: String) -> URL? {
        guard Self.good(id), let d = try? dir() else { return nil }
        return ["mp4", "jpg"].map { d.appendingPathComponent(id + "." + $0) }.first { FileManager.default.fileExists(atPath: $0.path) }
    }

    func delete(_ id: String) { if let f = find(id) { try? FileManager.default.removeItem(at: f) } }

    func image(_ id: String, _ base64: String) {
        queue.async {
            guard Self.good(id), base64.count <= 40_000_000, let data = Data(base64Encoded: base64), let d = try? self.dir(),
                  (try? data.write(to: d.appendingPathComponent(id + ".jpg"), options: .atomic)) != nil else { self.state(id, "\"state\":\"error\",\"code\":\"make\""); return }
            self.state(id, "\"state\":\"done\"")
        }
    }

    func cancel() { current?.cancel() }

    func export(_ json: String) {
        current?.cancel(); current = nil
        guard let spec = try? JSONDecoder().decode(StudioSpec.self, from: Data(json.utf8)), Self.good(spec.id), let d = try? dir(),
              let r = try? StudioRenderer(spec, assets: AssetSchemeHandler.bundledRoot()) else {
            state((try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any])?["id"] as? String ?? "", "\"state\":\"error\",\"code\":\"make\""); return
        }
        current = r; let id = spec.id
        UIApplication.shared.isIdleTimerDisabled = true
        r.progress = { [weak self] p in self?.state(id, "\"state\":\"progress\",\"p\":\(p)") }
        queue.async {
            let part = d.appendingPathComponent(id + ".part.mp4"), out = d.appendingPathComponent(id + ".mp4")
            do {
                if let free = try? d.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage, free > 0, free < max(150_000_000, Int64(Double(spec.rate) / 8 * spec.dur * 2.2)) { throw CocoaError(.fileWriteOutOfSpace) }
                try r.render(to: part)
                try? FileManager.default.removeItem(at: out); try FileManager.default.moveItem(at: part, to: out)
                self.state(id, "\"state\":\"done\"")
            } catch StudioError.cancelled { try? FileManager.default.removeItem(at: part) } catch {
                try? FileManager.default.removeItem(at: part)
                let code: String
                if case StudioError.net = error { code = "net" } else if (error as? CocoaError)?.code == .fileWriteOutOfSpace { code = "space" } else { code = "make" }
                self.state(id, "\"state\":\"error\",\"code\":\"\(code)\"")
            }
            DispatchQueue.main.async { if self.current === r { self.current = nil; UIApplication.shared.isIdleTimerDisabled = false } }
        }
    }

    func share(_ id: String) {
        guard let f = find(id), let presenter else { state(id, "\"state\":\"gallery\",\"ok\":false"); return }
        // a friendly name for the apps that show one
        let to = FileManager.default.temporaryDirectory.appendingPathComponent("Mushafi." + f.pathExtension)
        try? FileManager.default.removeItem(at: to)
        let url = (try? FileManager.default.copyItem(at: f, to: to)) != nil ? to : f
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = presenter.view; popover.permittedArrowDirections = []
            popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
        }
        presenter.topPresenter.present(sheet, animated: true)
    }

    func gallery(_ id: String) {
        guard let f = find(id) else { state(id, "\"state\":\"gallery\",\"ok\":false"); return }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else { self.state(id, "\"state\":\"gallery\",\"ok\":false"); return }
            PHPhotoLibrary.shared().performChanges({
                if f.pathExtension == "mp4" { PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: f) } else { PHAssetChangeRequest.creationRequestForAssetFromImage(atFileURL: f) }
            }) { ok, _ in self.state(id, "\"state\":\"gallery\",\"ok\":\(ok)") }
        }
    }
}
