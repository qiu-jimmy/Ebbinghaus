// 内容管理页面：对接后端内容管理接口
// 说明：统一使用全局导航栏工具，保持与其他页面一致的顶部占位
const navBarUtils = require('../../utils/navBar.js');
const api = require('../../utils/api.js');

Page({
	/**
	 * 页面的初始数据
	 */
	data: {
		// 顶部导航相关（通过工具函数统一设置）
		statusBarHeight: 0,
		navBarHeight: 0,
		totalNavHeight: 0,
		menuButtonInfo: null,
		// 未选/已选统计
		unselectedCount: 0,
		selectedCount: 0,
		// 当前激活的标签：'unselected' 或 'selected'
		activeTab: 'unselected',
		// 分类列表数据（总表 & 当前展示）
		categories: [],
		displayCategories: [],
		selectionMap: {},
		// 页面状态
		loading: false,
		// 规划记忆弹窗与曲线数据
		showPlanPopup: false,
		curvesLoading: false,
		curveDetailLoading: false,
		curvesLoaded: false,
		curveList: [],
		selectedCurveIndex: 0,
		selectedCurveDetail: null,
		// 添加内容弹窗
		showAddContentPopup: false,
		// 暗黑确认弹窗
		darkModal: {
			visible: false,
			title: '',
			content: '',
			confirmText: '确认'
		},
		// 搜索
		searchQuery: '',
		// 用户选中与 UI 状态缓存（用于页面返回时恢复选中状态）
		// - categories: 分类勾选状态 {categoryId: checked}
		// - contents: 内容勾选状态 {categoryId: {contentId: checked}}
		// - expanded: 分类展开状态 {categoryId: expandedBoolean}
		userSelectionState: {
			categories: {},
			contents: {},
			expanded: {}
		}
	},

	/**
	 * 点击内容行，跳转至编辑页面（由编辑页自行拉取详情）
	 */
	onContentRowTap(e) {
		const categoryId = e.currentTarget.dataset.categoryId;
		const contentId = e.currentTarget.dataset.contentId;
		const title = e.currentTarget.dataset.title || '';
		if (!contentId) {
			return;
		}
		const query = `categoryId=${encodeURIComponent(categoryId)}&memoryItemId=${encodeURIComponent(String(contentId))}&title=${encodeURIComponent(title)}&fromContentManage=1`;
		wx.navigateTo({
			url: `/pages/editMemory/editMemory?${query}`
		});
	},

	/**
	 * 返回按钮点击
	 */
	onBackTap() {
		// 优先返回上一页，否则回到首页
		const pages = getCurrentPages();
		if (pages.length > 1) {
			wx.navigateBack();
		} else {
			wx.switchTab({ url: '/pages/mine/mine' });
		}
	},

	/**
	 * 点击规划记忆按钮
	 */
	onPlanMemory() {
		if (!this.data.showPlanPopup) {
			this.setData({ showPlanPopup: true });
		}
		if (!this.data.curvesLoaded && !this.data.curvesLoading) {
			this.fetchPlanCurves();
		} else if (this.data.curveList.length > 0) {
			const current = this.data.curveList[this.data.selectedCurveIndex] || this.data.curveList[0];
			this.ensureCurveDetail(current);
		}
	},

	/**
	 * 关闭规划记忆弹窗
	 */
	closePlanPopup() {
		this.setData({ showPlanPopup: false });
	},

	/**
	 * 阻止弹窗冒泡关闭
	 */
	preventClose() {},

	/**
	 * 曲线选项点击
	 */
	onCurveOptionTap(e) {
		const index = Number(e.currentTarget.dataset.index);
		if (Number.isNaN(index) || index === this.data.selectedCurveIndex) {
			return;
		}
		this.setData({ selectedCurveIndex: index });
		const curve = this.data.curveList[index];
		if (curve) {
			this.ensureCurveDetail(curve);
		}
	},

	/**
	 * 确认选择曲线
	 */
	confirmPlanCurve() {
		const { curveList, selectedCurveIndex, categories, activeTab } = this.data;
		const selectedCurve = curveList[selectedCurveIndex];
		if (!selectedCurve) {
			wx.showToast({
				title: '请选择曲线',
				icon: 'none',
				duration: 2000
			});
			return;
		}
		// 只处理当前标签页下的分类，确保在"未选"页选中分类时只包含"未选"标签页的内容ID
		const currentTabCategories = this.filterCategories(categories, activeTab);
		const selectionMap = this.buildSelectionMap(currentTabCategories);
		let hasCheckedContent = false;
		let emptyCheckedCategoryName = '';

		// 只检查当前标签页下的分类
		(currentTabCategories || []).forEach(cat => {
			if (!cat) {
				return;
			}
			const catId = this.normalizeId(cat.id);
			const collectedIds = (selectionMap && catId) ? selectionMap[catId] : [];
			const contents = Array.isArray(cat.contents) ? cat.contents : [];

			if (collectedIds && collectedIds.length > 0) {
				hasCheckedContent = true;
			} else if (cat.checked && (!contents.length || cat.itemNums === 0)) {
				emptyCheckedCategoryName = cat.name || '所选分类';
			}
		});

		if (emptyCheckedCategoryName) {
			wx.showToast({
				title: `${emptyCheckedCategoryName}暂无内容`,
				icon: 'none',
				duration: 2000
			});
			return;
		}

		if (!hasCheckedContent) {
			wx.showToast({
				title: '请选择要规划的内容',
				icon: 'none',
				duration: 2000
			});
			return;
		}

		const token = this.getUserToken({ redirectOnEmpty: true, toastOnEmpty: true });
		if (!token) {
			return;
		}

		wx.showLoading({
			title: '规划中...',
			mask: true
		});

		const curveId = selectedCurve.id || selectedCurve.curveId;
		wx.request({
			url: `${api.BASE_URL}/memoryItems/PlanMemories`,
			method: 'POST',
			header: {
				'Content-Type': 'application/json',
				'satoken': token
			},
			data: {
				categoryIdAndMemoryItemIds: selectionMap,
				curveId: curveId
			},
			success: (res) => {
				const body = typeof res.data === 'string' ? (() => {
					try {
						return JSON.parse(res.data);
					} catch (e) {
						return {};
					}
				})() : (res.data || {});

				if (res.statusCode === 200 && body.code === 1) {
					wx.showToast({
						title: '规划成功',
						icon: 'success',
						duration: 2000
					});
					this.setData({ showPlanPopup: false });
					// 重新拉取内容管理数据，刷新未选/已选状态
					this.fetchContentManageData();
				} else {
					const msg = body.msg || body.message || '规划失败';
					wx.showToast({
						title: msg,
						icon: 'none',
						duration: 2000
					});
				}
			},
			fail: () => {
				wx.showToast({
					title: '网络请求失败',
					icon: 'none',
					duration: 2000
				});
			},
			complete: () => {
				wx.hideLoading();
			}
		});
	},

	/**
	 * 添加内容按钮点击事件
	 */
	onAddContent() {
		this.setData({ showAddContentPopup: true });
	},

	/**
	 * 关闭添加内容弹窗
	 */
	closeAddContentPopup() {
		this.setData({ showAddContentPopup: false });
	},

	/**
	 * 单个添加按钮点击事件
	 */
	onSingleAdd() {
		this.closeAddContentPopup();
		// 跳转到添加记忆内容页面，传递来源标识
		wx.navigateTo({
			url: '/pages/addMemory/addMemory?fromContentManage=1'
		});
	},

	/**
	 * 批量添加按钮点击事件
	 */
	onBatchAdd() {
		this.closeAddContentPopup();
		// 跳转到批量上传页面
		wx.navigateTo({
			url: '/pages/batchUpload/batchUpload'
		});
	},

	/**
	 * 停止记忆按钮点击事件
	 */
	onStopMemory() {
		const { categories, activeTab } = this.data;
		
		// 只处理当前标签页下的分类（已选页）
		const currentTabCategories = this.filterCategories(categories, activeTab);
		const selectionMap = this.buildSelectionMap(currentTabCategories);
		
		// 检查是否有选中的内容
		const hasCheckedContent = Object.keys(selectionMap).some(catId => {
			const ids = selectionMap[catId];
			return ids && ids.length > 0;
		});
		
		if (!hasCheckedContent) {
			wx.showToast({
				title: '请选择要停止记忆的内容',
				icon: 'none',
				duration: 2000
			});
			return;
		}
		
		// 确认停止记忆
		this._pendingModalAction = { type: 'stop', selectionMap };
		this.setData({
			darkModal: {
				visible: true,
				title: '确认停止记忆',
				content: '确定要停止选中内容的记忆规划吗？',
				confirmText: '确认停止'
			}
		});
	},

	executeStopMemory(selectionMap) {
		const token = this.getUserToken({ redirectOnEmpty: true, toastOnEmpty: true });
		if (!token) {
			return;
		}
		
		// 将 selectionMap 转换为后端需要的格式（保持字符串形式以避免精度丢失）
		const categoryIdAndMemoryItemIds = {};
		Object.keys(selectionMap).forEach(catId => {
			const memoryItemIds = selectionMap[catId].filter(id => id !== null && id !== undefined && id !== '');
			if (memoryItemIds.length > 0) {
				categoryIdAndMemoryItemIds[String(catId)] = memoryItemIds.map(id => String(id));
			}
		});
		
		wx.showLoading({
			title: '停止中...',
			mask: true
		});
		
		wx.request({
			url: `${api.BASE_URL}/memoryItems/batchStopMemoryItemsButton`,
			method: 'POST',
			header: {
				'Content-Type': 'application/json',
				'satoken': token
			},
			data: {
				categoryIdAndMemoryItemIds: categoryIdAndMemoryItemIds
			},
			success: (res) => {
				const body = typeof res.data === 'string' ? (() => {
					try {
						return JSON.parse(res.data);
					} catch (e) {
						return {};
					}
				})() : (res.data || {});
				
				if (res.statusCode === 200 && body.code === 1) {
					wx.showToast({
						title: '停止成功',
						icon: 'success',
						duration: 2000
					});

					// 停止记忆成功后，智能更新reviewQueue缓存，从中移除停止记忆的内容
					this.updateReviewQueueAfterStopMemory(categoryIdAndMemoryItemIds);

					// 重新拉取内容管理数据，刷新未选/已选状态
					this.fetchContentManageData();
				} else {
					const msg = body.msg || body.message || '停止失败';
					wx.showToast({
						title: msg,
						icon: 'none',
						duration: 2000
					});
				}
			},
			fail: () => {
				wx.showToast({
					title: '网络请求失败',
					icon: 'none',
					duration: 2000
				});
			},
			complete: () => {
				wx.hideLoading();
			}
		});
	},

	/**
	 * 删除按钮点击事件
	 */
	onDeleteReview() {
		const { categories, activeTab } = this.data;
		
		// 只处理当前标签页下的分类
		const currentTabCategories = this.filterCategories(categories, activeTab);
		const selectionMap = this.buildSelectionMap(currentTabCategories);
		
		// 检查是否有选中的内容
		const hasCheckedContent = Object.keys(selectionMap).some(catId => {
			const ids = selectionMap[catId];
			return ids && ids.length > 0;
		});
		
		if (!hasCheckedContent) {
			wx.showToast({
				title: '请选择要删除的内容',
				icon: 'none',
				duration: 2000
			});
			return;
		}
		
		// 确认删除
		this._pendingModalAction = { type: 'delete', selectionMap, activeTab };
		this.setData({
			darkModal: {
				visible: true,
				title: '确认删除',
				content: '删除后不可恢复，确定删除选中的内容吗？',
				confirmText: '确认删除'
			}
		});
	},

	onDarkModalCancel() {
		this._pendingModalAction = null;
		this.setData({ 'darkModal.visible': false });
	},

	onDarkModalConfirm() {
		const pending = this._pendingModalAction;
		this._pendingModalAction = null;
		this.setData({ 'darkModal.visible': false });
		if (!pending) {
			return;
		}
		if (pending.type === 'stop') {
			this.executeStopMemory(pending.selectionMap);
		} else if (pending.type === 'delete') {
			this.executeDeleteReview(pending.selectionMap, pending.activeTab);
		}
	},

	executeDeleteReview(selectionMap, activeTab) {
		const token = this.getUserToken({ redirectOnEmpty: true, toastOnEmpty: true });
		if (!token) {
			return;
		}
		
		// 将 selectionMap 转换为后端需要的格式（保持字符串形式以避免精度丢失）
		const categoryIdAndMemoryItemIds = {};
		Object.keys(selectionMap).forEach(catId => {
			const memoryItemIds = selectionMap[catId].filter(id => id !== null && id !== undefined && id !== '');
			if (memoryItemIds.length > 0) {
				categoryIdAndMemoryItemIds[String(catId)] = memoryItemIds.map(id => String(id));
			}
		});
		
		// 根据当前标签页确定 hasReviewPlan
		// 如果在"未选"标签页点击则传 false，如果在"已选"标签页点击则传 true
		const hasReviewPlan = activeTab === 'selected';
		
		wx.showLoading({
			title: '删除中...',
			mask: true
		});
		
		wx.request({
			url: `${api.BASE_URL}/memoryItems/deleteMemoryItemsButton`,
			method: 'DELETE',
			header: {
				'Content-Type': 'application/json',
				'satoken': token
			},
			data: {
				categoryIdAndMemoryItemIds: categoryIdAndMemoryItemIds,
				hasReviewPlan: hasReviewPlan
			},
			success: (res) => {
				const body = typeof res.data === 'string' ? (() => {
					try {
						return JSON.parse(res.data);
					} catch (e) {
						return {};
					}
				})() : (res.data || {});
				
				if (res.statusCode === 200 && body.code === 1) {
					wx.showToast({
						title: '删除成功',
						icon: 'success',
						duration: 2000
					});

					// 删除成功后，从reviewQueue缓存中移除已删除的内容
					this.updateReviewQueueAfterDelete(categoryIdAndMemoryItemIds);

					// 重新拉取内容管理数据，刷新未选/已选状态
					this.fetchContentManageData();
				} else {
					const msg = body.msg || body.message || '删除失败';
					wx.showToast({
						title: msg,
						icon: 'none',
						duration: 2000
					});
				}
			},
			fail: () => {
				wx.showToast({
					title: '网络请求失败',
					icon: 'none',
					duration: 2000
				});
			},
			complete: () => {
				wx.hideLoading();
			}
		});
	},

	/**
	 * 切换未选/已选标签
	 */
	onTabSwitch(e) {
		const tab = e.currentTarget.dataset.tab;
		if (tab && tab !== this.data.activeTab) {
			const displayCategories = this.getDisplayCategories(this.data.categories, tab, this.data.searchQuery);
			this.setData({
				activeTab: tab,
				displayCategories
			});
		}
	},

	/**
	 * 搜索输入
	 */
	onSearchInput(e) {
		const value = (e.detail && typeof e.detail.value === 'string') ? e.detail.value : '';
		const displayCategories = this.getDisplayCategories(this.data.categories, this.data.activeTab, value);
		this.setData({
			searchQuery: value,
			displayCategories
		});
	},

	/**
	 * 清空搜索
	 */
	onSearchClear() {
		if (!this.data.searchQuery) {
			return;
		}
		const displayCategories = this.getDisplayCategories(this.data.categories, this.data.activeTab, '');
		this.setData({
			searchQuery: '',
			displayCategories
		});
	},

	/**
	 * 切换分类选中状态
	 */
	onCategoryCheckboxTap(e) {
		const categoryId = e.currentTarget.dataset.id;
		const categories = this.data.categories.map(cat => {
			if (this.isSameId(cat.id, categoryId)) {
 				const newCat = Object.assign({}, cat);
 				// 只更新视觉勾选状态，不修改 selected（selected 表示后端返回的原始状态）
 				const nextChecked = !cat.checked;
 				newCat.checked = nextChecked;
 				newCat.contents = (cat.contents || []).map(content => ({
 					...content,
 					checked: nextChecked
 				}));
 				return newCat;
 			}
 			return cat;
 		});
		this.setCategories(categories, { updateCounts: false });
		// 保存用户选中状态
		this.saveUserSelectionState();
	},

	/**
	 * 切换分类展开/收起
	 */
	onCategoryTap(e) {
		const categoryId = e.currentTarget.dataset.id;
		const categories = this.toggleCategoryProp(categoryId, 'expanded');
		this.setCategories(categories, { updateCounts: false });
		// 保存用户选中状态
		this.saveUserSelectionState();
	},

	/**
	 * 保存用户当前勾选状态
	 */
	saveUserSelectionState() {
		const categorySelections = {};
		const contentSelections = {};
		const expandedSelections = {};

		(this.data.categories || []).forEach(cat => {
			if (!cat) {
				return;
			}
			const normalizedCatId = this.normalizeId(cat.id);
			if (!this.isValidId(normalizedCatId) && normalizedCatId !== '0') {
				return;
			}
			categorySelections[normalizedCatId] = Boolean(cat.checked);

			// 保存分类展开状态
			expandedSelections[normalizedCatId] = Boolean(cat.expanded);

			const contents = Array.isArray(cat.contents) ? cat.contents : [];
			contents.forEach(content => {
				const contentId = this.normalizeId(this.extractContentId(content));
				if (!this.isValidId(contentId) && contentId !== '0') {
					return;
				}
				if (!contentSelections[normalizedCatId]) {
					contentSelections[normalizedCatId] = {};
				}
				contentSelections[normalizedCatId][contentId] = Boolean(content.checked);
			});
		});

		this.setData({
			userSelectionState: {
				categories: categorySelections,
				contents: contentSelections
				,expanded: expandedSelections
			}
		});
	},

	/**
	 * 应用用户勾选状态到分类数据
	 */
	applyUserSelectionState(categories = [], selectionState = this.data.userSelectionState) {
		if (!selectionState || (!selectionState.categories && !selectionState.contents)) {
			return categories;
		}
		const categorySelections = selectionState.categories || {};
		const contentSelections = selectionState.contents || {};
		const expandedSelections = selectionState.expanded || {};

		return (categories || []).map(cat => {
			if (!cat) {
				return cat;
			}
			const normalizedCatId = this.normalizeId(cat.id);
			if (!this.isValidId(normalizedCatId) && normalizedCatId !== '0') {
				return cat;
			}

			let updatedCat = cat;
			const categoryChecked = categorySelections.hasOwnProperty(normalizedCatId)
				? categorySelections[normalizedCatId]
				: undefined;

			// 恢复展开状态（仅在有保存值时恢复，不存在则保留后端提供的默认）
			if (expandedSelections.hasOwnProperty(normalizedCatId)) {
				const shouldBeExpanded = Boolean(expandedSelections[normalizedCatId]);
				if (cat.expanded !== shouldBeExpanded) {
					updatedCat = Object.assign({}, updatedCat);
					updatedCat.expanded = shouldBeExpanded;
				}
			}

			if (typeof categoryChecked === 'boolean' && cat.checked !== categoryChecked) {
				updatedCat = Object.assign({}, updatedCat);
				updatedCat.checked = categoryChecked;
			}

			const targetContentSelections = contentSelections[normalizedCatId];
			const contents = Array.isArray(cat.contents) ? cat.contents : [];

			if (contents.length > 0) {
				let shouldCloneContents = false;
				const restoredContents = contents.map(content => {
					if (!content) {
						return content;
					}
					const contentId = this.normalizeId(this.extractContentId(content));
					if (!this.isValidId(contentId) && contentId !== '0') {
						return content;
					}

					let nextChecked;
					if (targetContentSelections && targetContentSelections.hasOwnProperty(contentId)) {
						nextChecked = targetContentSelections[contentId];
					} else if (typeof categoryChecked === 'boolean') {
						nextChecked = categoryChecked;
					}

					if (typeof nextChecked === 'boolean' && content.checked !== nextChecked) {
						shouldCloneContents = true;
						return Object.assign({}, content, { checked: nextChecked });
					}

					return content;
				});

				if (shouldCloneContents) {
					if (updatedCat === cat) {
						updatedCat = Object.assign({}, cat);
					}
					updatedCat.contents = restoredContents;
				}
			}

			return updatedCat;
		});
	},

	/**
	 * 切换内容项选中状态
	 */
	onContentCheckboxTap(e) {
		const categoryId = e.currentTarget.dataset.categoryId;
		const contentId = e.currentTarget.dataset.contentId;
		const categories = this.data.categories.map(cat => {
			if (this.isSameId(cat.id, categoryId)) {
				const newCat = Object.assign({}, cat);
				newCat.contents = (cat.contents || []).map(content => {
					if (this.matchesContentId(content, contentId)) {
						const newContent = Object.assign({}, content);
						// 只更新视觉勾选状态，不修改 selected（selected 表示后端返回的原始状态）
						newContent.checked = !content.checked;
						return newContent;
					}
					return content;
				});
				return newCat;
			}
			return cat;
		});
		this.setCategories(categories, { updateCounts: false });
		// 保存用户选中状态
		this.saveUserSelectionState();
	},

	/**
	 * 更新未选/已选计数
	 */
	updateCounts(categories = this.data.categories) {
		const { unselectedCount, selectedCount } = this.calculateCounts(categories);
		this.setData({
			unselectedCount,
			selectedCount
		});
	},

	calculateCounts(categories = []) {
		let unselectedCount = 0;
		let selectedCount = 0;

		(categories || []).forEach(cat => {
			if (cat.selected) {
				selectedCount++;
			} else {
				unselectedCount++;
			}
			(cat.contents || []).forEach(content => {
				if (content.selected) {
					selectedCount++;
				} else {
					unselectedCount++;
				}
			});
		});

		return {
			unselectedCount,
			selectedCount
		};
	},

	buildSelectionMap(categories = []) {
		const selectionMap = {};

		(categories || []).forEach(cat => {
			if (!cat) {
				return;
			}

			const catId = this.normalizeId(cat.id);
			if (!catId) {
				return;
			}

			const contents = Array.isArray(cat.contents) ? cat.contents.filter(Boolean) : [];
			const shouldIncludeAll = Boolean(cat.checked);
			const totalCount = typeof cat.itemNums === 'number' ? cat.itemNums : contents.length;
			const hasCompleteContentList = totalCount === 0 ? true : contents.length >= totalCount;

			let ids = [];

			if (shouldIncludeAll) {
				// 当分类被选中时，应该包含该分类下所有内容的ID
				// 优先使用 allContentIds（来自后端，包含所有ID）
				const normalizedAllIds = Array.isArray(cat.allContentIds) ? this.deduplicateNormalizedIds(cat.allContentIds) : [];
				// 同时从 contents 数组中提取ID（作为补充）
				const contentIds = contents
					.map(content => this.extractContentId(content))
					.filter(id => this.isValidId(id));
				
				// 合并两个来源的ID，去重
				// 如果 allContentIds 存在且不为空，优先使用它（因为它包含完整的ID列表）
				// 否则使用 contents 中的ID
				if (normalizedAllIds.length > 0) {
					// 优先使用 allContentIds，因为它应该包含该分类下的所有ID
					ids = normalizedAllIds;
					// 如果 contents 中有额外的ID（不在 allContentIds 中），也添加进去
					const normalizedContentIds = contentIds.map(id => this.normalizeId(id));
					const normalizedAllIdsSet = new Set(normalizedAllIds);
					const additionalIds = normalizedContentIds.filter(normalizedId => !normalizedAllIdsSet.has(normalizedId));
					if (additionalIds.length > 0) {
						ids = this.deduplicateNormalizedIds([].concat(normalizedAllIds, additionalIds));
					}
				} else if (contentIds.length > 0) {
					// 如果 allContentIds 不存在或为空，使用 contents 中的ID
					ids = this.deduplicateNormalizedIds(contentIds);
				} else {
					ids = [];
				}
			} else {
				ids = contents
					.filter(content => content && content.checked)
					.map(content => this.extractContentId(content))
					.filter(id => this.isValidId(id));
			}

			ids = this.deduplicateNormalizedIds(ids);

			if (ids.length > 0) {
				selectionMap[catId] = ids;
			}
		});

		return selectionMap;
	},

	extractContentId(content = {}) {
		if (!content) {
			return '';
		}
		const candidates = [
			content.id,
			content.itemId,
			content.memoryItemId,
			content.ID
		];

		for (let i = 0; i < candidates.length; i++) {
			const candidate = candidates[i];
			if (candidate || candidate === 0) {
				return candidate;
			}
		}
		return '';
	},

	normalizeId(value) {
		if (value === 0) {
			return '0';
		}
		if (value === null || value === undefined) {
			return '';
		}
		const str = String(value).trim();
		if (!str && str !== '0') {
			return '';
		}
		return str;
	},

	isValidId(value) {
		return value !== '' && value !== null && value !== undefined;
	},

	isSameId(a, b) {
		return this.normalizeId(a) === this.normalizeId(b);
	},

	matchesContentId(content = {}, targetId) {
		if (!content || (!targetId && targetId !== 0)) {
			return false;
		}
		const candidates = [
			content.id,
			content.itemId,
			content.memoryItemId,
			content.ID
		];
		return candidates.some(candidate => this.isSameId(candidate, targetId));
	},

	deduplicateNormalizedIds(ids = []) {
		const seen = new Set();
		const result = [];

		(ids || []).forEach(id => {
			if (!this.isValidId(id) && id !== 0) {
				return;
			}
			const normalized = this.normalizeId(id);
			if (!this.isValidId(normalized) && normalized !== '0') {
				return;
			}
			if (!seen.has(normalized)) {
				seen.add(normalized);
				result.push(normalized);
			}
		});

		return result;
	},

	normalizeIdCollection(value) {
		const collected = [];
		const traverse = (input) => {
			if (input === null || input === undefined) {
				return;
			}
			if (Array.isArray(input)) {
				input.forEach(traverse);
				return;
			}
			if (typeof input === 'object') {
				const extracted = this.extractContentId(input);
				if (this.isValidId(extracted) || extracted === 0) {
					collected.push(extracted);
					return;
				}
				Object.values(input).forEach(traverse);
				return;
			}
			if (typeof input === 'string') {
				const trimmed = input.trim();
				if (!trimmed) {
					return;
				}
				if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
					try {
						const parsed = JSON.parse(trimmed);
						traverse(parsed);
					} catch (e) {
						// ignore parse error
					}
					return;
				}
				if (/[,\uFF0C，;；|]/.test(trimmed)) {
					trimmed.split(/[,，\uFF0C;；|]+/).filter(Boolean).forEach(part => traverse(part));
					return;
				}
				if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
					collected.push(trimmed);
					return;
				}
				return;
			}
			if (typeof input === 'number' || typeof input === 'bigint') {
				collected.push(String(input));
			}
		};

		traverse(value);

		return collected
			.map(id => this.normalizeId(id))
			.filter(id => this.isValidId(id) || id === '0');
	},

	collectAllContentIdsFromSource(source = {}) {
		if (!source || typeof source !== 'object') {
			return [];
		}

		const candidateKeys = [
			'itemIds',
			'itemIdList',
			'itemIdArr',
			'itemIdArray',
			'itemIdStrList',
			'memoryItemIds',
			'memoryItemIdList',
			'memoryItemIdArr',
			'memoryItemIdArray',
			'memoryItemIdStrList',
			'contentIds',
			'contentIdList',
			'contentIdArray',
			'memoryIds',
			'memoryIdList',
			'memoryIdArray',
			'ids',
			'idList'
		];

		let collected = [];

		collected = collected.concat(this.normalizeIdCollection(source.items));
		collected = collected.concat(this.normalizeIdCollection(source.memoryItemList));
		collected = collected.concat(this.normalizeIdCollection(source.memoryItems));

		candidateKeys.forEach(key => {
			if (Object.prototype.hasOwnProperty.call(source, key)) {
				collected = collected.concat(this.normalizeIdCollection(source[key]));
			}
		});

		return this.deduplicateNormalizedIds(collected);
	},

	/**
	 * 设置分类数据并同步展示列表
	 * @param {Array} categories
	 * @param {Object} options
	 */
	setCategories(categories, options = {}) {
		const { updateCounts = true } = options;
		const selectionMap = this.buildSelectionMap(categories);
		const displayCategories = this.getDisplayCategories(categories, this.data.activeTab, this.data.searchQuery);
		const dataToSet = {
			categories,
			displayCategories,
			selectionMap
		};

		if (updateCounts) {
			const { unselectedCount, selectedCount } = this.calculateCounts(categories);
			dataToSet.unselectedCount = unselectedCount;
			dataToSet.selectedCount = selectedCount;
		}

		this.setData(dataToSet);
	},

	/**
	 * 根据分类ID切换布尔属性
	 * @param {Number} categoryId
	 * @param {String} prop
	 */
	toggleCategoryProp(categoryId, prop) {
		return this.data.categories.map(cat => {
			if (this.isSameId(cat.id, categoryId)) {
				const newCat = Object.assign({}, cat);
				newCat[prop] = !cat[prop];
				return newCat;
			}
			return cat;
		});
	},

	/**
	 * 按标签筛选分类
	 * @param {Array} categories
	 * @param {String} tab
	 */
	filterCategories(categories, tab) {
		return categories.filter(cat => cat.tabType === tab);
	},

	/**
	 * 按标签与关键字获取展示列表
	 */
	getDisplayCategories(categories = [], tab = 'unselected', searchQuery = '') {
		const filtered = this.filterCategories(categories, tab);
		if (!searchQuery) {
			return filtered;
		}
		const keyword = searchQuery.trim().toLowerCase();
		if (!keyword) {
			return filtered;
		}
		return filtered.reduce((acc, cat) => {
			const name = (cat.name || '').toLowerCase();
			const contents = Array.isArray(cat.contents) ? cat.contents : [];
			const titleMatchedContents = contents.filter(content => {
				if (!content) {
					return false;
				}
				const title = typeof content.title === 'string' ? content.title.toLowerCase() : '';
				return title.includes(keyword);
			});
			if (name.includes(keyword)) {
				acc.push(cat);
			} else if (titleMatchedContents.length > 0) {
				const cloned = Object.assign({}, cat, {
					expanded: true,
					contents: titleMatchedContents
				});
				acc.push(cloned);
			}
			return acc;
		}, []);
	},

	/**
	 * 获取规划可用曲线
	 */
	fetchPlanCurves() {
		const token = this.getUserToken({ redirectOnEmpty: true, toastOnEmpty: true });
		if (!token) {
			this.setData({ curvesLoading: false, showPlanPopup: false });
			return;
		}

		this.setData({ curvesLoading: true });
		wx.request({
			url: `${api.BASE_URL}/curves/getCurves`,
			method: 'GET',
			header: {
				'Content-Type': 'application/json',
				'satoken': token
			},
			success: (res) => {
				let list = [];
				if (res.statusCode === 200) {
					const body = res.data;
					if (body && body.code === 1 && Array.isArray(body.data)) {
						list = body.data;
					} else if (Array.isArray(body)) {
						list = body;
					}
				}

				if (list.length > 0) {
					this.setData({
						curveList: list,
						curvesLoaded: true,
						selectedCurveIndex: 0
					});
					this.ensureCurveDetail(list[0]);
				} else {
					this.setData({
						curveList: [],
						selectedCurveDetail: null,
						curvesLoaded: true
					});
					wx.showToast({
						title: '暂无可用曲线',
						icon: 'none'
					});
				}
			},
			fail: () => {
				wx.showToast({
					title: '获取曲线失败',
					icon: 'none'
				});
			},
			complete: () => {
				this.setData({ curvesLoading: false });
			}
		});
	},

	/**
	 * 确保存在曲线详情
	 * @param {Object} curve
	 */
	ensureCurveDetail(curve) {
		if (!curve) {
			return;
		}
		const curveId = curve.id || curve.curveId;
		if (!curveId) {
			return;
		}

		this.curveDetailCache = this.curveDetailCache || {};
		if (this.curveDetailCache[curveId]) {
			this.setData({ selectedCurveDetail: this.curveDetailCache[curveId] });
			return;
		}
		this.loadCurveDetail(curveId);
	},

	/**
	 * 拉取曲线详情
	 * @param {string|number} curveId
	 */
	loadCurveDetail(curveId) {
		const token = this.getUserToken({ redirectOnEmpty: true, toastOnEmpty: true });
		if (!token) {
			this.setData({ selectedCurveDetail: null });
			return;
		}

		this.setData({ curveDetailLoading: true });
		wx.request({
			url: `${api.BASE_URL}/curves/getCurvesDetail`,
			method: 'GET',
			header: {
				'Content-Type': 'application/json',
				'satoken': token
			},
			data: { id: curveId },
			success: (res) => {
				if (res.statusCode === 200 && res.data && res.data.code === 1) {
					const detail = this.formatCurveDetail(res.data.data || {});
					this.curveDetailCache = this.curveDetailCache || {};
					this.curveDetailCache[curveId] = detail;
					this.setData({ selectedCurveDetail: detail });
				} else {
					const msg = res.data && (res.data.msg || res.data.message) ? (res.data.msg || res.data.message) : '获取曲线详情失败';
					wx.showToast({
						title: msg,
						icon: 'none'
					});
				}
			},
			fail: () => {
				wx.showToast({
					title: '网络请求失败',
					icon: 'none'
				});
			},
			complete: () => {
				this.setData({ curveDetailLoading: false });
			}
		});
	},

	/**
	 * 曲线详情格式化
	 * @param {Object} detail
	 */
	formatCurveDetail(detail = {}) {
		const intervalTime = detail.intervalTime || '';
		const intervalList = intervalTime
			.split(/[,，]/)
			.map(item => item.trim())
			.filter(Boolean);
		return Object.assign({}, detail, { intervalList });
	},

	/**
	 * 调用后端接口获取内容管理数据
	 */
	fetchContentManageData() {
		const userInfo = wx.getStorageSync('userInfo');
		const token = userInfo ? userInfo.token : null;

		if (!token) {
			wx.navigateTo({
				url: '/pages/login/login'
			});
			return;
		}

		this.setData({ loading: true });

		wx.request({
			url: `${api.BASE_URL}/memoryItems/getContentManage`,
			method: 'GET',
			header: {
				'Content-Type': 'application/json',
				'satoken': token
			},
			// 以文本获取响应，先修正超大整数再解析，避免 itemId 精度丢失
			responseType: 'text',
			success: (res) => {
				let parsed;
				try {
					// 统一拿到原始 JSON 文本
					let raw = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
					// 将未被引号包裹的 itemId 数字替换为字符串："itemId":"123..."
					// 注意仅替换 value 为纯数字的情况，保留已有字符串形式
					const itemIdPattern = /"itemId"\s*:\s*"?(\d+)"?/g;
					const replacements = [];
					let m;
					itemIdPattern.lastIndex = 0;
					while ((m = itemIdPattern.exec(raw)) !== null) {
						const full = m[0];
						const numStr = m[1];
						// 只有在冒号后面不是引号（即为数字）时才替换
						const afterColon = full.slice(full.indexOf(':') + 1);
						if (!/^\s*"/.test(afterColon)) {
							replacements.push({ original: full, replacement: `"itemId":"${numStr}"` });
						}
					}
					for (let i = replacements.length - 1; i >= 0; i--) {
						const { original, replacement } = replacements[i];
						raw = raw.replace(original, replacement);
					}
					parsed = JSON.parse(raw);
				} catch (e) {
					// 失败则回退常规解析
					try {
						parsed = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
					} catch (e2) {
						parsed = res.data;
					}
				}

				if (res.statusCode === 200 && parsed && parsed.code === 1 && parsed.data) {
					const transformed = this.transformContentManageData(parsed.data);
					const categoriesWithSelection = this.applyUserSelectionState(transformed.categories);
					this.setData({
						unselectedCount: transformed.unselectedCount,
						selectedCount: transformed.selectedCount
					});
					this.setCategories(categoriesWithSelection, { updateCounts: false });
					this.saveUserSelectionState();
				} else {
					this.handleApiError('获取内容管理数据失败');
				}
			},
			fail: () => {
				this.handleApiError('网络请求失败');
			},
			complete: () => {
				this.setData({ loading: false });
			}
		});
	},

	/**
	 * 转换后端返回的数据结构以适配前端展示
	 * @param {Object} data
	 */
	transformContentManageData(data = {}) {
		const categories = [];
		
		const handleMap = (map = {}, tabType = 'unselected') => {
			Object.values(map).forEach(item => {
				const allContentIds = this.collectAllContentIdsFromSource(item);
				const contents = (item.items || [])
					.map(content => {
						const normalizedContentId = this.normalizeId(this.extractContentId(content));
						if (!this.isValidId(normalizedContentId) && normalizedContentId !== '0') {
							return null;
						}
						return {
							id: normalizedContentId,
							title: content.itemTitle,
							selected: tabType === 'selected',
							// 视觉勾选状态默认不选中
							checked: false
						};
					})
					.filter(Boolean);

				categories.push({
					id: String(item.categoryId),
					name: item.name,
					selected: tabType === 'selected',
					// 视觉勾选状态默认不选中
					checked: false,
					// 分类下内容数量（来自后端 itemNums）
					itemNums: typeof item.itemNums === 'number' ? item.itemNums : (item.items || []).length,
					expanded: false,
					tabType,
					// 只包含当前标签页下该分类的内容ID（不合并其他标签页的内容）
					allContentIds,
					contents
				});
			});
		};

		handleMap(data.unSelectCategoryMap, 'unselected');
		handleMap(data.SelectCategoryMap || data.selectCategoryMap, 'selected');

		return {
			categories,
			unselectedCount: data.unSelectItemNums || 0,
			selectedCount: data.selectItemNums || 0
		};
	},

	/**
	 * 统一处理接口错误
	 * @param {String} message
	 */
	handleApiError(message) {
		wx.showToast({
			title: message,
			icon: 'none',
			duration: 2000
		});
	},

	/**
	 * 生命周期：设置统一导航栏占位
	 */
	onLoad() {
		// 使用统一函数设置页面的导航栏相关数据
		navBarUtils.setPageNavBarData(this);
		this.curveDetailCache = {};
		// 首次进入页面时已经在 onLoad 中发起请求，返回时再进入由 onShow 触发刷新
		this._skipNextShowRefresh = true;
		this.fetchContentManageData();
	},
	onShow() {
		if (this._skipNextShowRefresh) {
			this._skipNextShowRefresh = false;
			return;
		}
		this.fetchContentManageData();
	},

	/**
	 * 获取用户 token
	 * @param {Object} options
	 */
	getUserToken(options = {}) {
		const { redirectOnEmpty = false, toastOnEmpty = false } = options;
		const userInfo = wx.getStorageSync('userInfo');
		const token = userInfo ? userInfo.token : null;
		if (!token) {
			if (toastOnEmpty) {
				wx.showToast({
					title: '请先登录',
					icon: 'none',
					duration: 2000
				});
			}
			if (redirectOnEmpty) {
				wx.navigateTo({
					url: '/pages/login/login'
				});
			}
		}
		return token;
	},

	/**
	 * 删除内容后智能更新reviewQueue缓存
	 * 从reviewQueue中移除已删除的内容，并更新相关计数
	 * @param {Object} categoryIdAndMemoryItemIds - 分类ID与内容ID的映射 {categoryId: [memoryItemId1, memoryItemId2, ...]}
	 */
	updateReviewQueueAfterDelete(categoryIdAndMemoryItemIds) {
		try {
			// 获取当前的reviewQueue缓存
			const cachedQueue = wx.getStorageSync('reviewQueue');

			if (!cachedQueue || !cachedQueue.reviewList || !Array.isArray(cachedQueue.reviewList)) {
				console.log('reviewQueue缓存不存在或格式不正确，跳过更新');
				return;
			}

			// 将要删除的内容ID收集到一个Set中，便于快速查找
			const memoryItemIdsToRemove = new Set();
			Object.values(categoryIdAndMemoryItemIds).forEach(memoryItemIds => {
				memoryItemIds.forEach(id => {
					memoryItemIdsToRemove.add(String(id));
				});
			});

			// 从reviewList中过滤掉要删除的内容
			const originalReviewList = cachedQueue.reviewList;
			const updatedReviewList = originalReviewList.filter(item => {
				const itemId = String(item.memoryItemId || '');
				return !memoryItemIdsToRemove.has(itemId);
			});

			// 计算移除了多少个内容
			const removedCount = originalReviewList.length - updatedReviewList.length;

			if (removedCount === 0) {
				console.log('reviewQueue中没有找到要删除的内容，跳过更新');
				return;
			}

			// 更新缓存数据
			const updatedCache = {
				reviewList: updatedReviewList,
				curIndex: Math.min(cachedQueue.curIndex, updatedReviewList.length - 1), // 确保索引不越界
				completedCount: Math.min(cachedQueue.completedCount, updatedReviewList.length), // 确保完成数量不越界
				originalReviewCount: Math.max(cachedQueue.originalReviewCount - removedCount, 0), // 原始总数减少
				reviewMode: cachedQueue.reviewMode,
				timestamp: Date.now() // 更新时间戳
			};

			// 保存更新后的缓存
			wx.setStorageSync('reviewQueue', updatedCache);

			console.log(`删除内容成功，已从reviewQueue中移除${removedCount}个内容，缓存已更新`);

		} catch (e) {
			console.error('更新reviewQueue缓存失败:', e);
			// 如果更新失败，清除缓存以确保数据一致性
			try {
				wx.removeStorageSync('reviewQueue');
				console.log('更新reviewQueue缓存失败，已清除缓存');
			} catch (clearError) {
				console.error('清除reviewQueue缓存也失败:', clearError);
			}
		}
	},

	/**
	 * 停止记忆后智能更新reviewQueue缓存
	 * 从reviewQueue中移除停止记忆的内容，并更新相关计数
	 * @param {Object} categoryIdAndMemoryItemIds - 分类ID与内容ID的映射 {categoryId: [memoryItemId1, memoryItemId2, ...]}
	 */
	updateReviewQueueAfterStopMemory(categoryIdAndMemoryItemIds) {
		try {
			// 获取当前的reviewQueue缓存
			const cachedQueue = wx.getStorageSync('reviewQueue');

			if (!cachedQueue || !cachedQueue.reviewList || !Array.isArray(cachedQueue.reviewList)) {
				console.log('reviewQueue缓存不存在或格式不正确，跳过更新');
				return;
			}

			// 将要停止记忆的内容ID收集到一个Set中，便于快速查找
			const memoryItemIdsToRemove = new Set();
			Object.values(categoryIdAndMemoryItemIds).forEach(memoryItemIds => {
				memoryItemIds.forEach(id => {
					memoryItemIdsToRemove.add(String(id));
				});
			});

			// 从reviewList中过滤掉要停止记忆的内容
			const originalReviewList = cachedQueue.reviewList;
			const updatedReviewList = originalReviewList.filter(item => {
				const itemId = String(item.memoryItemId || '');
				return !memoryItemIdsToRemove.has(itemId);
			});

			// 计算移除了多少个内容
			const removedCount = originalReviewList.length - updatedReviewList.length;

			if (removedCount === 0) {
				console.log('reviewQueue中没有找到要停止记忆的内容，跳过更新');
				return;
			}

			// 更新缓存数据
			const updatedCache = {
				reviewList: updatedReviewList,
				curIndex: Math.min(cachedQueue.curIndex, updatedReviewList.length - 1), // 确保索引不越界
				completedCount: cachedQueue.completedCount, // 完成数量保持不变
				originalReviewCount: Math.max(cachedQueue.originalReviewCount - removedCount, 0), // 原始总数减少
				reviewMode: cachedQueue.reviewMode,
				timestamp: Date.now() // 更新时间戳
			};

			// 保存更新后的缓存
			wx.setStorageSync('reviewQueue', updatedCache);

			console.log(`停止记忆成功，已从reviewQueue中移除${removedCount}个内容，缓存已更新`);

		} catch (e) {
			console.error('更新reviewQueue缓存失败:', e);
			// 如果更新失败，清除缓存以确保数据一致性
			try {
				wx.removeStorageSync('reviewQueue');
				console.log('更新reviewQueue缓存失败，已清除缓存');
			} catch (clearError) {
				console.error('清除reviewQueue缓存也失败:', clearError);
			}
		}
	}
});


