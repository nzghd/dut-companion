import ExpoModulesCore
import Foundation
import PDFKit
import UIKit
import UniformTypeIdentifiers
import Vision

private func message(_ content: [String: Any]) -> String {
  guard let bytes = try? JSONSerialization.data(withJSONObject: content),
        let text = String(data: bytes, encoding: .utf8) else {
    return #"{"type":"error","reason":"read"}"#
  }
  return text
}

public final class PolicyReaderModule: Module {
  private let reader = PolicyPicker()

  public func definition() -> ModuleDefinition {
    Name("PolicyReader")
    Function("progress") { self.reader.status() }
    Function("cancel") { (token: String) in
      DispatchQueue.main.async { self.reader.cancel(token) }
    }
    AsyncFunction("pick") { (token: String, promise: Promise) in
      guard let host = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(message(["type":"error", "reason":"read"]))
        return
      }
      self.reader.present(host, token: token, promise: promise)
    }.runOnQueue(.main)
    OnDestroy { [weak self] in
      DispatchQueue.main.async { self?.reader.cancel(nil) }
    }
  }
}

private final class PolicyPicker: NSObject, UIDocumentPickerDelegate {
  private let lock = NSLock()
  private var progress = ""
  private var token: String?
  private var pending: Promise?
  private weak var controller: UIDocumentPickerViewController?

  func status() -> String {
    lock.lock()
    defer { lock.unlock() }
    return progress
  }

  private func active(_ expected: String, report: String? = nil) -> Bool {
    lock.lock()
    defer { lock.unlock() }
    if token != expected { return false }
    if let report { progress = report }
    return true
  }

  func present(_ host: UIViewController, token: String, promise: Promise) {
    guard pending == nil else {
      promise.resolve(message(["type":"error","reason":"read"]))
      return
    }
    pending = promise
    lock.lock()
    self.token = token
    progress = ""
    lock.unlock()
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf], asCopy: false)
    picker.allowsMultipleSelection = false
    picker.delegate = self
    controller = picker
    host.present(picker, animated: true)
  }

  private func finish(_ response: String) {
    lock.lock()
    token = nil
    lock.unlock()
    pending?.resolve(response)
    pending = nil
    controller = nil
  }

  func cancel(_ expected: String?) {
    if let expected, !active(expected) { return }
    controller?.dismiss(animated: true)
    finish(message(["type":"cancel"]))
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    if controller === self.controller { cancel(nil) }
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    guard controller === self.controller, let url = urls.first, let expected = token else {
      cancel(nil)
      return
    }
    DispatchQueue.global(qos: .userInitiated).async {
      let result = self.read(url, expected)
      DispatchQueue.main.async {
        if self.active(expected) { self.finish(result) }
      }
    }
  }

  private func read(_ url: URL, _ expected: String) -> String {
    func fail(_ reason: String) -> String { message(["type":"error","reason":reason]) }
    let scoped = url.startAccessingSecurityScopedResource()
    defer { if scoped { url.stopAccessingSecurityScopedResource() } }
    guard url.isFileURL, let handle = try? FileHandle(forReadingFrom: url) else { return fail("read") }
    defer { try? handle.close() }
    let cap = 16 * 1024 * 1024
    guard let bytes = try? handle.read(upToCount: cap + 1) else { return fail("read") }
    guard bytes.count <= cap else { return fail("size") }
    guard let pdf = PDFDocument(data: bytes) else { return fail("format") }
    guard !pdf.isLocked else { return fail("password") }
    guard pdf.pageCount > 0 && pdf.pageCount <= 50 else { return fail("pages") }
    var pages: [[String:Any]] = []
    for i in 0..<pdf.pageCount {
      guard let page = pdf.page(at: i) else { return fail("read") }
      var text = page.string ?? ""
      let scan = text.filter { $0.isLetter }.count < 8
      let progress = message(["type":"progress", "n":i+1, "count":pdf.pageCount, "scanned":scan])
      guard active(expected, report: progress) else { return message(["type":"cancel"]) }
      if scan {
        guard let result = autoreleasepool(invoking: { self.recognize(page) }) else { return fail("scan") }
        text = result
      }
      if text.utf16.count > 18000 { return fail("dense") }
      pages.append(["page":i+1,"text":text,"scan":scan])
    }
    return message(["type":"result","pages":pages])
  }

  private func recognize(_ page: PDFPage) -> String? {
    guard let image = page.thumbnail(of: CGSize(width: 1600,height: 2200), for: .mediaBox).cgImage else { return nil }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["zh-Hans", "en-US"]
    request.usesLanguageCorrection = true
    do {
      try VNImageRequestHandler(cgImage: image,options: [:]).perform([request])
      let words = (request.results ?? []).sorted { $0.boundingBox.midY > $1.boundingBox.midY }
      var rows: [[VNRecognizedTextObservation]] = []
      for word in words {
        if let last = rows.last?.first,
           abs(last.boundingBox.midY - word.boundingBox.midY) < max(last.boundingBox.height,word.boundingBox.height) * 0.55 {
          rows[rows.count-1].append(word)
        } else { rows.append([word]) }
      }
      return rows.map { row in
        let tokens = row.sorted { $0.boundingBox.minX < $1.boundingBox.minX }
          .compactMap { $0.topCandidates(1).first?.string }
        return tokens.joined(separator: tokens.count == 2 && Int(tokens[0]) != nil ? " | " : " ")
      }.joined(separator: "\n")
    } catch { return nil }
  }
}
