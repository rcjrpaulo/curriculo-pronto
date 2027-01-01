// Extracts the text and the number of pages of a PDF with PDFKit (macOS).
// Usage: swift pdf-text.swift file.pdf
import Foundation
import PDFKit

guard CommandLine.arguments.count > 1, let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])) else {
  FileHandle.standardError.write("could not open the PDF\n".data(using: .utf8)!)
  exit(2)
}
print("PAGES=\(doc.pageCount)")
print(doc.string ?? "")
