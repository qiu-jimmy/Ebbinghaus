package cn.zoom.ebh.mcp;

import cn.dev33.satoken.stp.StpUtil;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
@RequestMapping("/user/mcp-import-preview")
public class McpImportPreviewController {
    private final McpImportPreviewService previews;
    private final McpPreviewFileService files;

    public McpImportPreviewController(McpImportPreviewService previews, McpPreviewFileService files) {
        this.previews = previews;
        this.files = files;
    }

    @GetMapping
    public ResponseEntity<McpImportPreviewService.Preview> latest(@RequestParam(required = false) String afterPreviewId) {
        var preview = previews.latest(StpUtil.getLoginIdAsLong());
        if (preview == null || preview.previewId().equals(afterPreviewId)) {
            return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(preview);
    }

    @PostMapping("/received")
    public ResponseEntity<Void> received(@RequestParam String previewId) throws IOException {
        long userId = StpUtil.getLoginIdAsLong();
        try {
            files.remove(userId, previewId);
        } catch (IllegalArgumentException malformedId) {
            return ResponseEntity.badRequest().build();
        }
        previews.acknowledge(userId, previewId);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    }

    @GetMapping("/media/{uploadId}/{index}")
    public ResponseEntity<?> media(@PathVariable String uploadId, @PathVariable int index) throws IOException {
        McpPreviewFileService.Download image;
        try {
            image = files.image(StpUtil.getLoginIdAsLong(), uploadId, index);
        } catch (IllegalArgumentException malformedId) {
            return ResponseEntity.notFound().build();
        }
        if (image == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentLength(image.size())
                .contentType(MediaType.APPLICATION_OCTET_STREAM).body(image.resource());
    }
}
