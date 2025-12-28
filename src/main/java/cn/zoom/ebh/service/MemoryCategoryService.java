package cn.zoom.ebh.service;

import cn.zoom.ebh.dto.CategoryDTO;
import cn.zoom.ebh.dto.UpdateCategoryDTO;
import cn.zoom.ebh.entity.MemoryCategoriesItems;
import cn.zoom.ebh.result.Result;
import cn.zoom.ebh.vo.AllMemoryCategoryVO;
import cn.zoom.ebh.vo.CategoryDetailVO;
import cn.zoom.ebh.vo.MemoryCategoryVO;
import cn.zoom.ebh.vo.PlanMessageVO;

import java.util.List;

/**
 * @param
 * @return
 * @Date: 2025-10-18-14:56
 */
public interface MemoryCategoryService {
    List<MemoryCategoryVO> getCategoryList();

    PlanMessageVO getPlanMessage();

    List<MemoryCategoryVO> searchCategory(String keyword);

    void addCategory(CategoryDTO categoryDTO);

    List<MemoryCategoriesItems> deleteCategory(Long deleteCategoryID);

    List<MemoryCategoriesItems> deleteCategories(List<Long> deleteCategoryIDs);

    List<AllMemoryCategoryVO> searchAllCategory(String keyword);

    List<CategoryDetailVO> getCategoryDetail(Long categoryId);

    Result addOtherCategory(Long categoryId);

    void updateCategory(UpdateCategoryDTO updateCategoryDTO);
}
