// Extrai o texto e o número de páginas de um PDF com o PDFKit (macOS).
// Uso: swift pdf-texto.swift arquivo.pdf
import Foundation
import PDFKit

guard CommandLine.arguments.count > 1, let doc = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])) else {
  FileHandle.standardError.write("não consegui abrir o PDF\n".data(using: .utf8)!)
  exit(2)
}
print("PAGINAS=\(doc.pageCount)")
print(doc.string ?? "")
