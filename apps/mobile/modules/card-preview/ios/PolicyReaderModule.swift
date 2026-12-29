import AVFoundation
import PhotosUI
import ImageIO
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
    AsyncFunction("pickStudy") { (token: String, mode: String, first: Int, promise: Promise) in
      guard let host = self.appContext?.utilities?.currentViewController(),
            ["file", "camera", "gallery"].contains(mode), (1...99999).contains(first) else {
        promise.resolve(message(["type":"error", "reason":"read"]))
        return
      }
      self.reader.present(host, token: token, promise: promise, mode: mode, first: first)
    }.runOnQueue(.main)
    OnDestroy { [weak self] in
      DispatchQueue.main.async { self?.reader.cancel(nil) }
    }
  }
}

private final class PolicyPicker: NSObject, UIDocumentPickerDelegate, PHPickerViewControllerDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
  private let lock = NSLock()
  private var progress = ""
  private var token: String?
  private var pending: Promise?
  private weak var controller: UIViewController?
  private var mode = "policy"
  private var first = 1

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

  func present(_ host: UIViewController, token: String, promise: Promise, mode: String = "policy", first: Int = 1) {
    guard pending == nil else {
      promise.resolve(message(["type":"error","reason":"read"]))
      return
    }
    pending = promise
    lock.lock()
    self.token = token
    progress = ""
    lock.unlock()
    self.mode = mode
    self.first = first
    if mode == "camera" {
      let status = AVCaptureDevice.authorizationStatus(for: .video)
      guard UIImagePickerController.isSourceTypeAvailable(.camera),
            status != .denied && status != .restricted else {
        finish(message(["type":"error", "reason":"camera"]))
        return
      }
      let camera = UIImagePickerController()
      camera.sourceType = .camera
      camera.mediaTypes = [UTType.image.identifier]
      camera.delegate = self
      controller = camera
      host.present(camera, animated: true)
      return
    }
    if mode == "gallery" {
      var config = PHPickerConfiguration()
      config.selectionLimit = 1
      config.filter = .images
      let images = PHPickerViewController(configuration: config)
      images.delegate = self
      controller = images
      host.present(images, animated: true)
      return
    }
    var types: [UTType] = [.pdf]
    if mode == "file" {
      types += [.utf8PlainText, .plainText, .image]
      types += ["pptx","docx","md"].compactMap { UTType(filenameExtension: $0) }
    }
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: false)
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
    guard controller === self.controller else { return }
    guard let url = urls.first, let expected = token else {
      cancel(nil)
      return
    }
    let study = mode != "policy", first = self.first
    DispatchQueue.global(qos: .userInitiated).async {
      let result = self.read(url, expected, study: study, first: first)
      DispatchQueue.main.async {
        if self.active(expected) { self.finish(result) }
      }
    }
  }

  func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
    if picker === controller { cancel(nil) }
  }

  func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
    guard picker === controller, let expected = token else { return }
    picker.dismiss(animated: true)
    guard let photo = info[.originalImage] as? UIImage,
          photo.size.width > 0, photo.size.height > 0 else {
      finish(message(["type":"error", "reason":"image"]))
      return
    }
    let factor = min(1, 2200 / max(photo.size.width, photo.size.height))
    let size = CGSize(width: photo.size.width * factor, height: photo.size.height * factor)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let image = UIGraphicsImageRenderer(size: size, format: format).image { _ in
      photo.draw(in: CGRect(origin: .zero, size: size))
    }.cgImage
    DispatchQueue.global(qos: .userInitiated).async {
      let result = self.photograph(image, expected)
      DispatchQueue.main.async { if self.active(expected) { self.finish(result) } }
    }
  }

  func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
    guard picker === controller, let expected = token else { return }
    picker.dismiss(animated: true)
    guard let provider = results.first?.itemProvider else {
      finish(message(["type":"cancel"]))
      return
    }
    provider.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
      let result = url.map { self.read($0, expected, study: true, first: 1, imageOnly: true) }
        ?? message(["type":"error","reason":"image"])
      DispatchQueue.main.async { if self.active(expected) { self.finish(result) } }
    }
  }

  private func photograph(_ image: CGImage?, _ expected: String) -> String {
    let progress = message(["type":"progress", "n":1, "count":1, "scanned":true])
    guard active(expected, report: progress), let image else {
      return message(["type":"error","reason":"scan"])
    }
    let text = recognize(image) ?? ""
    guard text.utf16.count <= 18000 else { return message(["type":"error","reason":"dense"]) }
    var payload: [String:Any] = ["type":"result", "kind":"image", "total":1,
      "pages":[["page":1,"text":text,"scan":true] as [String:Any]]]
    if let jpeg = UIImage(cgImage: image).jpegData(compressionQuality: 0.76), jpeg.count <= 1350000 {
      payload["photo"] = ["jpeg":jpeg.base64EncodedString(),"width":image.width,"height":image.height] as [String:Any]
    }
    return message(payload)
  }

  private func read(_ url: URL, _ expected: String, study: Bool, first: Int, imageOnly: Bool = false) -> String {
    func fail(_ reason: String) -> String { message(["type":"error","reason":reason]) }
    let scoped = url.startAccessingSecurityScopedResource()
    defer { if scoped { url.stopAccessingSecurityScopedResource() } }
    guard url.isFileURL, let handle = try? FileHandle(forReadingFrom: url) else { return fail("read") }
    defer { try? handle.close() }
    let cap = 16 * 1024 * 1024
    guard let bytes = try? handle.read(upToCount: cap + 1) else { return fail("read") }
    guard bytes.count <= cap else { return fail("size") }
    if study {
      let ext = url.pathExtension.lowercased()
      if imageOnly || UTType(filenameExtension: ext)?.conforms(to: .image) == true {
        guard let source = CGImageSourceCreateWithData(bytes as CFData, nil) else { return fail("image") }
        let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways:true,
          kCGImageSourceCreateThumbnailWithTransform:true, kCGImageSourceThumbnailMaxPixelSize:2200]
        return photograph(CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary), expected)
      }
      if ["docx","pptx","txt","md","markdown"].contains(ext) {
        let kind = ["docx","pptx"].contains(ext) ? ext : "text"
        return message(["type":"file", "format":kind, "data":bytes.base64EncodedString()])
      }
      guard ext == "pdf" else { return fail("format") }
    }
    guard let pdf = PDFDocument(data: bytes) else { return fail("format") }
    guard !pdf.isLocked else { return fail("password") }
    guard pdf.pageCount > 0 && (study || pdf.pageCount <= 50) else { return fail("pages") }
    guard first > 0 && first <= pdf.pageCount else { return fail("range") }
    let last = study ? min(first + 39, pdf.pageCount) : pdf.pageCount
    var pages: [[String:Any]] = []
    for i in (first-1)..<last {
      guard let page = pdf.page(at: i) else { return fail("read") }
      var text = page.string ?? ""
      let scan = study ? text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty : text.filter { $0.isLetter }.count < 8
      let progress = message(["type":"progress", "n":i+1, "count":last, "scanned":scan])
      guard active(expected, report: progress) else { return message(["type":"cancel"]) }
      if scan {
        guard let result = autoreleasepool(invoking: { self.recognize(page) }) else { return fail("scan") }
        text = result
      }
      if text.utf16.count > 18000 { return fail("dense") }
      pages.append(["page":i+1,"text":text,"scan":scan])
    }
    if study { return message(["type":"result", "kind":"pdf", "pages":pages, "total":pdf.pageCount]) }
    return message(["type":"result","pages":pages])
  }

  private func recognize(_ page: PDFPage) -> String? {
    guard let image = page.thumbnail(of: CGSize(width: 1600,height: 2200), for: .mediaBox).cgImage else { return nil }
    return recognize(image)
  }

  private func recognize(_ image: CGImage) -> String? {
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
