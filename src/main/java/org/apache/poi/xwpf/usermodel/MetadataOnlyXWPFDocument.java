package org.apache.poi.xwpf.usermodel;

import org.apache.poi.openxml4j.opc.OPCPackage;

import java.io.IOException;

/** Read-only DOCX view that keeps picture relations without opening media streams. */
public final class MetadataOnlyXWPFDocument extends XWPFDocument {
    public MetadataOnlyXWPFDocument(OPCPackage pkg) throws IOException {
        super(pkg);
    }

    @Override
    void registerPackagePictureData(XWPFPictureData picture) {
        // POI 5.2.4 builds a checksum index for picture insertion; preview only reads relationships.
    }
}
