package cn.zoom.ebh.mcp;

import cn.zoom.ebh.constant.RedisConstants;
import cn.zoom.ebh.dto.CategoryDTO;
import cn.zoom.ebh.dto.MemoryItemDTO;
import cn.zoom.ebh.service.DailyReviewPlanService;
import cn.zoom.ebh.service.MemoryCategoryService;
import cn.zoom.ebh.service.MemoryItemService;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
public class McpMemoryService {
    private final JdbcTemplate jdbc;
    private final MemoryCategoryService categories;
    private final MemoryItemService items;
    private final DailyReviewPlanService daily;
    private final StringRedisTemplate redis;

    public McpMemoryService(JdbcTemplate jdbc, MemoryCategoryService categories, MemoryItemService items,
                            DailyReviewPlanService daily, StringRedisTemplate redis) {
        this.jdbc = jdbc;
        this.categories = categories;
        this.items = items;
        this.daily = daily;
        this.redis = redis;
    }

    public Category createCategory(long userId, String name, String details) {
        CategoryDTO input = new CategoryDTO();
        input.setName(name);
        input.setDetails(details);
        input.setIconUrl("icon:book");
        return new Category(categories.addCategory(userId, input).toString(), name);
    }

    @Transactional
    public Map<String, String> addItem(long userId, Long categoryId, String categoryName, String title,
                                       String content, String hint, boolean reviewToday) {
        jdbc.queryForObject("SELECT id FROM users WHERE id = ? FOR UPDATE", Long.class, userId);
        Category category = category(userId, categoryId, categoryName, true);
        List<Long> curves = jdbc.queryForList("""
                SELECT id FROM memory_curves WHERE user_id = ? ORDER BY created_at, id LIMIT 1
                """, Long.class, userId);
        if (curves.isEmpty()) {
            throw new IllegalArgumentException("Set up a review curve in the mini program first.");
        }
        LocalDate today = LocalDate.now();
        MemoryItemDTO input = new MemoryItemDTO();
        input.setCategoryId(Long.valueOf(category.categoryId()));
        input.setCurveId(curves.get(0));
        input.setTitle(title);
        input.setContent(content);
        input.setHint(hint);
        input.setCreatedAt(today);
        input.setNeedReview(reviewToday);
        return Map.of("memoryItemId", items.addMemoryItem(userId, input, today).toString(),
                "categoryId", category.categoryId());
    }

    @Transactional
    public Map<String, Object> deleteItem(long userId, long itemId) {
        if (jdbc.queryForList("SELECT id FROM memory_items WHERE user_id = ? AND id = ? FOR UPDATE",
                Long.class, userId, itemId).isEmpty()) {
            throw new IllegalArgumentException("Memory item not found in this account.");
        }
        jdbc.update("DELETE FROM daily_review_plans WHERE user_id = ? AND memory_item_id = ?", userId, itemId);
        items.deleteMemoryItem(itemId);
        redis.delete(RedisConstants.USER_DAILY_KEY + userId);
        return Map.of("deleted", true, "memoryItemId", Long.toString(itemId));
    }

    @Transactional
    public Map<String, Object> deleteCategory(long userId, Long categoryId, String categoryName) {
        Category category = category(userId, categoryId, categoryName, true);
        long id = Long.parseLong(category.categoryId());
        Boolean hasItems = jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM memory_categories_items WHERE category_id = ?)
                    OR EXISTS(SELECT 1 FROM memory_items WHERE category_id = ?)
                """, Boolean.class, id, id);
        if (Boolean.TRUE.equals(hasItems)) {
            throw new IllegalArgumentException("Category is not empty. Remove its memory items first.");
        }
        jdbc.update("DELETE FROM memory_categories WHERE id = ? AND user_id = ?", id, userId);
        return Map.of("deleted", true, "categoryId", category.categoryId());
    }

    public ReviewPage today(long userId, int offset, int limit) {
        LocalDate today = LocalDate.now();
        daily.generateDailyReviewPlan(userId, today);
        List<ReviewItem> results = jdbc.query("""
                SELECT i.id, c.id AS category_id, c.name AS category_name, i.title, i.content, i.hint,
                       d.review_stage, p.total_stages
                FROM daily_review_plans d
                JOIN memory_items i ON i.id = d.memory_item_id AND i.user_id = d.user_id
                JOIN memory_categories c ON c.id = d.category_id AND c.user_id = d.user_id
                JOIN ebbinghaus_plans p ON p.memory_item_id = i.id AND p.user_id = d.user_id
                WHERE d.user_id = ? AND d.review_date = ? AND d.is_completed = 0
                ORDER BY d.id LIMIT ? OFFSET ?
                """, (row, rowNum) -> new ReviewItem(row.getString("id"), row.getString("category_id"),
                row.getString("category_name"), row.getString("title"), row.getString("content"),
                row.getString("hint"), row.getInt("review_stage"), row.getObject("total_stages", Integer.class)),
                userId, today, limit + 1, offset);
        boolean hasMore = results.size() > limit;
        return new ReviewPage(today.toString(), hasMore ? results.subList(0, limit) : results,
                hasMore ? offset + limit : null);
    }

    public ProgressReport progress(long userId, Long categoryId, String categoryName) {
        Category category = category(userId, categoryId, categoryName, false);
        LocalDate today = LocalDate.now();
        daily.generateDailyReviewPlan(userId, today);
        long id = Long.parseLong(category.categoryId());
        Progress todaysTasks = jdbc.queryForObject("""
                SELECT COUNT(*) AS total, COUNT(CASE WHEN d.is_completed = 1 THEN 1 END) AS completed
                FROM daily_review_plans d
                JOIN memory_items i ON i.id = d.memory_item_id AND i.user_id = d.user_id
                WHERE d.user_id = ? AND d.category_id = ? AND d.review_date = ?
                """, (row, n) -> counts(row.getLong("completed"), row.getLong("total")), userId, id, today);
        Progress cycle = jdbc.queryForObject("""
                SELECT COUNT(DISTINCT p.memory_item_id) AS total,
                    COUNT(DISTINCT CASE WHEN p.is_completed = 1
                        OR (p.total_stages > 0 AND p.current_stage >= p.total_stages)
                        THEN p.memory_item_id END) AS completed
                FROM ebbinghaus_plans p
                JOIN memory_items i ON i.id = p.memory_item_id AND i.user_id = p.user_id
                WHERE p.user_id = ? AND (p.category_id = ? OR (p.category_id IS NULL AND i.category_id = ?))
                """, (row, n) -> counts(row.getLong("completed"), row.getLong("total")), userId, id, id);
        return new ProgressReport(category.categoryId(), category.name(), today.toString(), todaysTasks, cycle);
    }

    private Category category(long userId, Long id, String name, boolean lock) {
        if (id == null && name == null) {
            throw new IllegalArgumentException("Supply categoryId or categoryName.");
        }
        String lookup = id == null ? "name = ?" : "id = ?";
        List<Category> found = jdbc.query("SELECT id, name FROM memory_categories WHERE user_id = ? AND "
                        + lookup + " LIMIT 2" + (lock ? " FOR UPDATE" : ""),
                (row, n) -> new Category(row.getString("id"), row.getString("name")), userId, id == null ? name : id);
        if (found.isEmpty()) {
            throw new IllegalArgumentException("Category not found in this account.");
        }
        if (found.size() > 1) {
            throw new IllegalArgumentException("More than one category has that name. Supply categoryId.");
        }
        return found.get(0);
    }

    private static Progress counts(long completed, long total) {
        BigDecimal percentage = total == 0 ? null : BigDecimal.valueOf(completed).movePointRight(2)
                .divide(BigDecimal.valueOf(total), 2, RoundingMode.HALF_UP);
        return new Progress(completed, total, percentage);
    }

    public record Category(String categoryId, String name) {}
    public record ReviewItem(String memoryItemId, String categoryId, String categoryName, String title,
                             String content, String hint, int reviewStage, Integer totalStages) {}
    public record ReviewPage(String date, List<ReviewItem> items, Integer nextOffset) {}
    public record Progress(long completed, long total, BigDecimal percentage) {}
    public record ProgressReport(String categoryId, String categoryName, String date, Progress today, Progress cycle) {}
}
