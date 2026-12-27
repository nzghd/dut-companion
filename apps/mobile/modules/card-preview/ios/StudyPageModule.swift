import CoreGraphics
import ExpoModulesCore
import UIKit

public final class StudyPageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StudyPage")
    View(CardSheet.self) {
      Events("onError")
      Prop("uri") { (sheet: CardSheet, value: String?) in
        sheet.request = value
      }
      OnViewDidUpdateProps { (sheet: CardSheet) in
        sheet.refresh()
      }
    }
  }
}

// Render only single-page files which the app's card store has materialized.
// Neither the page size in the document nor a pinch gesture controls the allocation.
private enum PageRaster {
  enum Failure: String, Error {
    case unreadable, password
  }

  static func render(_ address: String) -> Result<UIImage, Failure> {
    guard let url = URL(string: address), url.isFileURL,
          (url.host ?? "").isEmpty, url.query == nil, url.fragment == nil
    else { return .failure(.unreadable) }

    let local = url.standardizedFileURL.resolvingSymlinksInPath()
    let folders: [FileManager.SearchPathDirectory] = [.documentDirectory, .cachesDirectory]
    let roots = folders.compactMap { FileManager.default.urls(for: $0, in: .userDomainMask).first }
    let parent = local.deletingLastPathComponent().path
    guard roots.contains(where: { $0.resolvingSymlinksInPath().path == parent }),
          local.lastPathComponent.hasPrefix("dut-card-"), local.pathExtension == "pdf",
          let book = CGPDFDocument(local as CFURL)
    else { return .failure(.unreadable) }
    if book.isEncrypted && !book.isUnlocked { return .failure(.password) }
    guard book.numberOfPages == 1, let page = book.page(at: 1),
          !page.getBoxRect(.mediaBox).isEmpty
    else { return .failure(.unreadable) }

    let bounds = CGRect(x: 0, y: 0, width: 1500, height: 2200)
    let settings = UIGraphicsImageRendererFormat()
    settings.scale = 1
    settings.opaque = true
    settings.preferredRange = .standard
    let canvas = UIGraphicsImageRenderer(bounds: bounds, format: settings)
    let bitmap = canvas.image { output in
      let cg = output.cgContext
      cg.setFillColor(UIColor.white.cgColor)
      cg.fill(bounds)
      cg.translateBy(x: 0, y: bounds.height)
      cg.scaleBy(x: 1, y: -1)
      cg.concatenate(page.getDrawingTransform(.mediaBox, rect: bounds, rotate: 0, preserveAspectRatio: true))
      cg.drawPDFPage(page)
    }
    return .success(bitmap)
  }
}

private final class CardSheet: ExpoView, UIScrollViewDelegate {
  let onError = EventDispatcher()
  var request: String?
  private var current: String?
  private var generation = 0
  private var viewport = CGSize.zero
  private let scroll = UIScrollView()
  private let page = UIImageView()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .white
    scroll.minimumZoomScale = 1
    scroll.maximumZoomScale = 3
    scroll.contentInsetAdjustmentBehavior = .never
    scroll.delegate = self
    page.contentMode = .scaleAspectFit
    scroll.addSubview(page)
    addSubview(scroll)
    let tap = UITapGestureRecognizer(target: self, action: #selector(magnify(_:)))
    tap.numberOfTapsRequired = 2
    scroll.addGestureRecognizer(tap)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard viewport != bounds.size, !bounds.isEmpty else { return }
    viewport = bounds.size
    scroll.setZoomScale(1, animated: false)
    scroll.frame = bounds
    page.frame = CGRect(origin: .zero, size: viewport)
    scroll.contentSize = viewport
  }

  func viewForZooming(in scrollView: UIScrollView) -> UIView? { page }

  @objc private func magnify(_ sender: UITapGestureRecognizer) {
    if scroll.zoomScale > 1 {
      scroll.setZoomScale(1, animated: true)
      return
    }
    let point = sender.location(in: page)
    let area = CGRect(x: point.x - viewport.width / 4, y: point.y - viewport.height / 4,
                      width: viewport.width / 2, height: viewport.height / 2)
    scroll.zoom(to: area, animated: true)
  }

  func refresh() {
    guard request != current else { return }
    generation += 1
    current = request
    page.image = nil
    scroll.setZoomScale(1, animated: false)
    guard let address = request else { return }
    let ticket = generation
    DispatchQueue.global(qos: .userInitiated).async { [weak self] in
      let result = autoreleasepool { PageRaster.render(address) }
      DispatchQueue.main.async { [weak self] in
        guard let sheet = self, sheet.generation == ticket else { return }
        switch result {
        case .success(let image): sheet.page.image = image
        case .failure(let issue): sheet.onError(["reason": issue.rawValue])
        }
      }
    }
  }
}
