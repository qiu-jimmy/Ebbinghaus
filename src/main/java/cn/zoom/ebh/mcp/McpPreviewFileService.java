package cn.zoom.ebh.mcp;

import cn.zoom.ebh.service.UploadQuotaService;
import cn.zoom.ebh.utils.PreviewImportParser;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.InputStreamResource;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.FilterInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.HashMap;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;

@Service
public class McpPreviewFileService {
    private static final Pattern MEDIA = Pattern.compile("(?:docx://|xlsx://)((?:word|xl)/media/[^/\\\\\\x00-\\x1f]+)");
    private static final Set<String> EXTENSIONS = Set.of(".docx", ".xlsx", ".txt", ".md");
    private static final Duration IDLE_LIMIT = Duration.ofHours(24);
    private final Path root = Path.of(System.getProperty("java.io.tmpdir"), "ebh-mcp-import-files");
    private final UploadQuotaService quota;
    private final ObjectMapper json;

    public McpPreviewFileService(UploadQuotaService quota, ObjectMapper json) {
        this.quota = quota;
        this.json = json;
    }

    public UploadedFile upload(long userId, MultipartFile file) throws IOException {
        String name = file.getOriginalFilename();
        int dot = name == null ? -1 : name.lastIndexOf('.');
        String extension = dot == -1 ? "" : name.substring(dot).toLowerCase(Locale.ROOT);
        if (file.isEmpty() || !EXTENSIONS.contains(extension) || name.contains("/") || name.contains("\\")) {
            throw new IllegalArgumentException("Upload a valid Word, Excel, TXT or Markdown file.");
        }
        charge(userId, file.getSize());

        String id = UUID.randomUUID().toString();
        Path folder = folder(userId, id);
        Files.createDirectories(folder);
        try {
            Path document = folder.resolve("document").toAbsolutePath();
            file.transferTo(document);
            List<McpImportPreviewService.Card> cards = parse(document, extension, name);
            if (cards.isEmpty()) throw new IllegalArgumentException("No memory cards were found in the file.");
            json.writeValue(folder.resolve("manifest.json").toFile(), new Manifest(name, cards));
            touch(folder);
            return new UploadedFile(id, name, cards.size());
        } catch (Exception e) {
            remove(userId, id);
            if (e instanceof IllegalArgumentException badInput) throw badInput;
            throw new IllegalArgumentException("Unable to read the document. Check the batch upload format.", e);
        }
    }

    void charge(long userId, long bytes) {
        long remaining = quota.consume(userId, bytes);
        if (remaining >= 0) throw new IllegalArgumentException("Monthly upload quota exceeded. Remaining bytes: " + remaining);
    }

    public Manifest manifest(long userId, String id) throws IOException {
        Path folder = folder(userId, id);
        Path manifest = folder.resolve("manifest.json");
        if (!Files.isRegularFile(manifest)) return null;
        touch(folder);
        return json.readValue(manifest.toFile(), Manifest.class);
    }

    public Download image(long userId, String id, int index) throws IOException {
        Manifest manifest = manifest(userId, id);
        if (manifest == null || index < 0) return null;
        var target = manifest.cards().stream().flatMap(card -> card.modules().stream())
                .filter(block -> block.mediaIndex() != null && block.mediaIndex() == index).findFirst();
        if (target.isEmpty() || target.get().size() == null || target.get().size() <= 0) return null;
        ZipFile archive = new ZipFile(folder(userId, id).resolve("document").toFile());
        try {
            var entry = archive.getEntry(target.get().imagePath());
            if (entry == null || entry.isDirectory()) {
                archive.close();
                return null;
            }
            var stream = new FilterInputStream(archive.getInputStream(entry)) {
                @Override public void close() throws IOException {
                    try { super.close(); } finally { archive.close(); }
                }
            };
            return new Download(new InputStreamResource(stream), entry.getSize());
        } catch (IOException | RuntimeException e) {
            archive.close();
            throw e;
        }
    }

    public void remove(long userId, String id) throws IOException {
        removeFolder(folder(userId, id));
    }

    @Scheduled(fixedDelay = 900_000)
    void cleanExpired() throws IOException {
        if (!Files.isDirectory(root)) return;
        Instant expired = Instant.now().minus(IDLE_LIMIT);
        try (var folders = Files.list(root)) {
            for (Path folder : folders.filter(Files::isDirectory).toList()) {
                if (Files.getLastModifiedTime(folder).toInstant().isBefore(expired)) removeFolder(folder);
            }
        }
    }

    private List<McpImportPreviewService.Card> parse(Path doc, String extension, String name) throws Exception {
        var rows = PreviewImportParser.parse(doc, extension, name);
        var cards = new ArrayList<McpImportPreviewService.Card>(rows.size());
        try (ZipFile archive = extension.equals(".docx") || extension.equals(".xlsx") ? new ZipFile(doc.toFile()) : null) {
            var mediaIndexes = new HashMap<String, Integer>();
            for (var row : rows) {
                var blocks = new ArrayList<McpImportPreviewService.Module>();
                for (String block : row.get("content").split("/!&")) {
                    if (block.isBlank()) continue;
                    var media = MEDIA.matcher(block);
                    if (archive != null && media.matches()) {
                        String path = media.group(1);
                        var entry = archive.getEntry(path);
                        blocks.add(new McpImportPreviewService.Module("image", null, null, null,
                                entry == null || entry.isDirectory() ? null : entry.getSize(),
                                mediaIndexes.computeIfAbsent(path, ignored -> mediaIndexes.size()), path));
                    } else {
                        blocks.add(new McpImportPreviewService.Module("text", block, null, null, null, null, null));
                    }
                }
                cards.add(new McpImportPreviewService.Card(row.get("title"), null, row.get("hint"), blocks));
            }
        }
        return cards;
    }

    private Path folder(long userId, String id) {
        if (!UUID.fromString(id).toString().equals(id)) throw new IllegalArgumentException("Invalid uploadId.");
        return root.resolve(userId + "-" + id);
    }

    private static void touch(Path folder) throws IOException {
        Files.setLastModifiedTime(folder, FileTime.from(Instant.now()));
    }

    private static void removeFolder(Path folder) throws IOException {
        Files.deleteIfExists(folder.resolve("manifest.json"));
        Files.deleteIfExists(folder.resolve("document"));
        Files.deleteIfExists(folder);
    }

    public record UploadedFile(String uploadId, String sourceName, int count) {}
    public record Manifest(String sourceName, List<McpImportPreviewService.Card> cards) {}
    public record Download(InputStreamResource resource, long size) {}
}
