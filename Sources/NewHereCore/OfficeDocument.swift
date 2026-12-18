import Foundation

/// Small, offline Office Open XML starter documents. Each package has real editable
/// content and internal relationships; no Office installation or automation is needed.
/// The package shape follows Microsoft's WordprocessingML, SpreadsheetML, and
/// PresentationML structure documentation (linked in the Office creation ADR).
enum OfficeDocument {
    private static let relationshipNamespace = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    private static let drawingNamespace = "http://schemas.openxmlformats.org/drawingml/2006/main"
    private static let presentationNamespace = "http://schemas.openxmlformats.org/presentationml/2006/main"
    private static let spreadsheetNamespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"

    static let word: Data = package(main: "word/document.xml", parts: [
        Part("word/document.xml", "wordprocessingml.document.main", """
        <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
          <w:body><w:p/><w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body>
        </w:document>
        """)
    ])

    static let excel: Data = package(main: "xl/workbook.xml", parts: [
        Part("xl/workbook.xml", "spreadsheetml.sheet.main", """
        <workbook xmlns="\(spreadsheetNamespace)" xmlns:r="\(relationshipNamespace)">
          <bookViews><workbookView activeTab="0"/></bookViews>
          <sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets>
        </workbook>
        """),
        Part("xl/worksheets/sheet1.xml", "spreadsheetml.worksheet", """
        <worksheet xmlns="\(spreadsheetNamespace)">
          <sheetViews><sheetView tabSelected="1" workbookViewId="0"><selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>
          <sheetFormatPr defaultRowHeight="15"/><sheetData/>
        </worksheet>
        """),
        Part("xl/_rels/workbook.xml.rels", relationships: [("worksheet", "worksheets/sheet1.xml")])
    ])

    static let powerpoint: Data = package(main: "ppt/presentation.xml", parts: [
        Part("ppt/presentation.xml", "presentationml.presentation.main", """
        <p:presentation xmlns:p="\(presentationNamespace)" xmlns:r="\(relationshipNamespace)">
          <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
          <p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>
          <p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/>
          <p:defaultTextStyle/>
        </p:presentation>
        """),
        Part("ppt/_rels/presentation.xml.rels", relationships: [
            ("slideMaster", "slideMasters/slideMaster1.xml"), ("slide", "slides/slide1.xml"),
            ("presProps", "presProps.xml"), ("theme", "theme/theme1.xml")
        ]),
        Part("ppt/presProps.xml", "presentationml.presProps", "<p:presentationPr xmlns:p=\"\(presentationNamespace)\"/>"),
        Part("ppt/slides/slide1.xml", "presentationml.slide", """
        <p:sld xmlns:p="\(presentationNamespace)" xmlns:a="\(drawingNamespace)">
          <p:cSld>\(emptyShapeTree)</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
        </p:sld>
        """),
        Part("ppt/slides/_rels/slide1.xml.rels", relationships: [("slideLayout", "../slideLayouts/slideLayout1.xml")]),
        Part("ppt/slideLayouts/slideLayout1.xml", "presentationml.slideLayout", """
        <p:sldLayout xmlns:p="\(presentationNamespace)" xmlns:a="\(drawingNamespace)" type="blank" preserve="1">
          <p:cSld name="Blank">\(emptyShapeTree)</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
        </p:sldLayout>
        """),
        Part("ppt/slideLayouts/_rels/slideLayout1.xml.rels", relationships: [("slideMaster", "../slideMasters/slideMaster1.xml")]),
        Part("ppt/slideMasters/slideMaster1.xml", "presentationml.slideMaster", """
        <p:sldMaster xmlns:p="\(presentationNamespace)" xmlns:a="\(drawingNamespace)" xmlns:r="\(relationshipNamespace)">
          <p:cSld>\(emptyShapeTree)</p:cSld>
          <p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>
          <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
          <p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles>
        </p:sldMaster>
        """),
        Part("ppt/slideMasters/_rels/slideMaster1.xml.rels", relationships: [
            ("slideLayout", "../slideLayouts/slideLayout1.xml"), ("theme", "../theme/theme1.xml")
        ]),
        Part("ppt/theme/theme1.xml", "theme", theme)
    ])

    private static let emptyShapeTree = """
    <p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
    </p:spTree>
    """

    private static let theme: String = {
        let colors: [(String, String)] = [
            ("dk1", "000000"), ("lt1", "FFFFFF"), ("dk2", "243746"), ("lt2", "F3F5F7"),
            ("accent1", "2B66C9"), ("accent2", "218567"), ("accent3", "D67A32"),
            ("accent4", "8261BA"), ("accent5", "2A91A8"), ("accent6", "C55668"),
            ("hlink", "0563C1"), ("folHlink", "954F72")
        ]
        let colorScheme = colors.map { "<a:\($0.0)><a:srgbClr val=\"\($0.1)\"/></a:\($0.0)>" }.joined()
        let fill = "<a:solidFill><a:schemeClr val=\"phClr\"/></a:solidFill>"
        let line = "<a:ln w=\"12700\" cap=\"flat\" cmpd=\"sng\" algn=\"ctr\">\(fill)<a:prstDash val=\"solid\"/><a:miter lim=\"800000\"/></a:ln>"
        // DrawingML requires at least three entries in each style matrix list.
        return """
        <a:theme xmlns:a="\(drawingNamespace)" name="New Here">
          <a:themeElements>
            <a:clrScheme name="New Here">\(colorScheme)</a:clrScheme>
            <a:fontScheme name="New Here">
              <a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>
              <a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>
            </a:fontScheme>
            <a:fmtScheme name="New Here">
              <a:fillStyleLst>\(String(repeating: fill, count: 3))</a:fillStyleLst>
              <a:lnStyleLst>\(String(repeating: line, count: 3))</a:lnStyleLst>
              <a:effectStyleLst>\(String(repeating: "<a:effectStyle><a:effectLst/></a:effectStyle>", count: 3))</a:effectStyleLst>
              <a:bgFillStyleLst>\(String(repeating: fill, count: 3))</a:bgFillStyleLst>
            </a:fmtScheme>
          </a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/>
        </a:theme>
        """
    }()

    private struct Part {
        let name: String
        let contentType: String?
        let xml: String

        init(_ name: String, _ type: String, _ xml: String) {
            self.name = name
            contentType = "application/vnd.openxmlformats-officedocument.\(type)+xml"
            self.xml = xml
        }

        init(_ name: String, relationships: [(String, String)]) {
            self.name = name
            contentType = nil
            xml = "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" + relationships.enumerated().map {
                "<Relationship Id=\"rId\($0.offset + 1)\" Type=\"\(relationshipNamespace)/\($0.element.0)\" Target=\"\($0.element.1)\"/>"
            }.joined() + "</Relationships>"
        }
    }

    private static func package(main: String, parts: [Part]) -> Data {
        let types = """
        <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Default Extension="xml" ContentType="application/xml"/>
          \(parts.compactMap { part in part.contentType.map { "<Override PartName=\"/\(part.name)\" ContentType=\"\($0)\"/>" } }.joined())
        </Types>
        """
        let root = Part("_rels/.rels", relationships: [("officeDocument", main)])
        let xmlParts = [("[Content_Types].xml", types), (root.name, root.xml)] + parts.map { ($0.name, $0.xml) }
        return StoredZIP.archive(xmlParts.map { ($0.0, Data(("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n" + $0.1).utf8)) })
    }
}

/// The fixed starter payloads are tiny. ZIP's stored method avoids a compression
/// dependency, subprocesses, temporary files, and sandbox-sensitive resource paths.
private enum StoredZIP {
    static func archive(_ entries: [(String, Data)]) -> Data {
        var output = Data()
        var directory = Data()
        for (path, content) in entries {
            let name = Data(path.utf8)
            let checksum = crc32(content)
            let offset = UInt32(output.count)
            output.appendLE(UInt32(0x04034b50))
            output.appendLE(UInt16(20)) // Required version.
            output.appendLE(UInt16(0x0800)) // UTF-8 filenames.
            output.appendLE(UInt16(0)) // Stored, uncompressed.
            output.appendLE(UInt16(0))
            output.appendLE(UInt16(0x0021)) // 1980-01-01, deterministic DOS timestamp.
            output.appendLE(checksum)
            output.appendLE(UInt32(content.count))
            output.appendLE(UInt32(content.count))
            output.appendLE(UInt16(name.count))
            output.appendLE(UInt16(0))
            output.append(name)
            output.append(content)

            directory.appendLE(UInt32(0x02014b50))
            directory.appendLE(UInt16(20))
            directory.appendLE(UInt16(20))
            directory.appendLE(UInt16(0x0800))
            directory.appendLE(UInt16(0))
            directory.appendLE(UInt16(0))
            directory.appendLE(UInt16(0x0021))
            directory.appendLE(checksum)
            directory.appendLE(UInt32(content.count))
            directory.appendLE(UInt32(content.count))
            directory.appendLE(UInt16(name.count))
            directory.appendLE(UInt16(0)) // Extra field.
            directory.appendLE(UInt16(0)) // Comment.
            directory.appendLE(UInt16(0)) // Disk.
            directory.appendLE(UInt16(0)) // Internal attributes.
            directory.appendLE(UInt32(0)) // External attributes.
            directory.appendLE(offset)
            directory.append(name)
        }
        let directoryOffset = UInt32(output.count)
        output.append(directory)
        output.appendLE(UInt32(0x06054b50))
        output.appendLE(UInt16(0))
        output.appendLE(UInt16(0))
        output.appendLE(UInt16(entries.count))
        output.appendLE(UInt16(entries.count))
        output.appendLE(UInt32(directory.count))
        output.appendLE(directoryOffset)
        output.appendLE(UInt16(0))
        return output
    }

    private static func crc32(_ bytes: Data) -> UInt32 {
        var crc = UInt32.max
        for byte in bytes {
            crc ^= UInt32(byte)
            for _ in 0..<8 { crc = (crc >> 1) ^ ((crc & 1) == 1 ? 0xedb88320 : 0) }
        }
        return ~crc
    }
}

private extension Data {
    mutating func appendLE<T: FixedWidthInteger>(_ number: T) {
        var value = number.littleEndian
        Swift.withUnsafeBytes(of: &value) { append(contentsOf: $0) }
    }
}
