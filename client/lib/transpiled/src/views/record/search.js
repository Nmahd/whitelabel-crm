define("views/record/search", ["exports", "view", "helpers/misc/stored-text-search", "ui/autocomplete", "views/search/filter", "utils", "ui", "views/modals/save-filters", "underscore", "bullbone"], function (_exports, _view, _storedTextSearch, _autocomplete, _filter, _utils, _ui, _saveFilters, _underscore, _bullbone) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
  _storedTextSearch = _interopRequireDefault(_storedTextSearch);
  _autocomplete = _interopRequireDefault(_autocomplete);
  _filter = _interopRequireDefault(_filter);
  _utils = _interopRequireDefault(_utils);
  _ui = _interopRequireDefault(_ui);
  _saveFilters = _interopRequireDefault(_saveFilters);
  _underscore = _interopRequireDefault(_underscore);
  function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
  /************************************************************************
   * This file is part of EspoCRM.
   *
   * EspoCRM – Open Source CRM application.
   * Copyright (C) 2014-2026 EspoCRM, Inc.
   * Website: https://www.espocrm.com
   *
   * This program is free software: you can redistribute it and/or modify
   * it under the terms of the GNU Affero General Public License as published by
   * the Free Software Foundation, either version 3 of the License, or
   * (at your option) any later version.
   *
   * This program is distributed in the hope that it will be useful,
   * but WITHOUT ANY WARRANTY; without even the implied warranty of
   * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
   * GNU Affero General Public License for more details.
   *
   * You should have received a copy of the GNU Affero General Public License
   * along with this program. If not, see <https://www.gnu.org/licenses/>.
   *
   * The interactive user interfaces in modified source and object code versions
   * of this program must display Appropriate Legal Notices, as required under
   * Section 5 of the GNU Affero General Public License version 3.
   *
   * In accordance with Section 7(b) of the GNU Affero General Public License version 3,
   * these Appropriate Legal Notices must retain the display of the "EspoCRM" word.
   ************************************************************************/

  /**
   * A search panel view.
   */
  class SearchView extends _view.default {
    constructor(options) {
      super(options);
    }
    template = 'record/search';
    fieldFilterList = null;
    textFilter = '';
    presetName = null;
    primary = null;
    bool = null;
    filtersLayoutName = 'filters';
    disableSavePreset = false;
    textFilterDisabled = false;
    toShowApplyFiltersButton = false;
    toShowResetFiltersText = false;
    isSearchedWithAdvancedFilter = false;
    primaryFiltersDisabled = false;
    viewModeIconClassMap = {
      list: 'fas fa-align-justify',
      kanban: 'fas fa-align-left fa-rotate-90'
    };
    FIELD_QUICK_SEARCH_COUNT_THRESHOLD = 4;
    autocompleteLimit = 7;
    currentFilterLabelList = null;
    data() {
      return {
        scope: this.scope,
        entityType: this.entityType,
        textFilter: this.textFilter,
        bool: this.bool || {},
        boolFilterList: this.boolFilterList,
        hasFieldQuickSearch: this.fieldFilterList.length >= this.FIELD_QUICK_SEARCH_COUNT_THRESHOLD,
        filterFieldDataList: this.getFilterFieldDataList(),
        filterDataList: this.getFilterDataList(),
        presetName: this.presetName,
        presetFilterList: this.getPresetFilterList(),
        leftDropdown: this.hasLeftDropdown(),
        textFilterDisabled: this.textFilterDisabled,
        viewMode: this.viewMode,
        viewModeDataList: this.viewModeDataList || [],
        hasViewModeSwitcher: this.viewModeList && this.viewModeList.length > 1,
        isWide: this.options.isWide,
        toShowApplyFiltersButton: this.toShowApplyFiltersButton,
        toShowResetFiltersText: this.toShowResetFiltersText,
        primaryFiltersDisabled: this.primaryFiltersDisabled
      };
    }
    setup() {
      this.setupEventHandlers();
      if (!this.collection.entityType) {
        throw new Error("No entity type.");
      }
      this.entityType = this.collection.entityType;
      this.scope = this.options.scope || this.entityType;
      this.filtersLayoutName = this.options.filtersLayoutName || this.filtersLayoutName;
      this.primaryFiltersDisabled = this.options.primaryFiltersDisabled || this.primaryFiltersDisabled;
      this.viewModeIconClassMap = {
        ...this.viewModeIconClassMap,
        ...this.getMetadata().get(`clientDefs.${this.scope}.viewModeIconClassMap`)
      };
      this.searchManager = this.options.searchManager;
      this.storedTextSearchHelper = new _storedTextSearch.default(this.options.storageKey ?? this.scope);
      this.textSearchStoringDisabled = this.getPreferences().get('textSearchStoringDisabled');
      this.textFilterDisabled = this.options.textFilterDisabled || this.textFilterDisabled || this.getMetadata().get(['clientDefs', this.scope, 'textFilterDisabled']);
      if ('disableSavePreset' in this.options) {
        this.disableSavePreset = this.options.disableSavePreset;
      }
      this.viewMode = this.options.viewMode;
      this.viewModeList = this.options.viewModeList ?? null;
      this.addReadyCondition(() => {
        return this.fieldFilterList !== null;
      });
      const boolFilterList = this.getMetadata().get(['clientDefs', this.scope, 'boolFilterList']) ?? [];
      this.boolFilterList = boolFilterList.filter(item => {
        if (typeof item === 'string') {
          return true;
        }
        item = item || {};
        if (item.aux) {
          return false;
        }
        if (item.inPortalDisabled && this.getUser().isPortal()) {
          return false;
        }
        if (item.isPortalOnly && !this.getUser().isPortal()) {
          return false;
        }
        if (item.accessDataList) {
          if (!_utils.default.checkAccessDataList(item.accessDataList, this.getAcl(), this.getUser())) {
            return false;
          }
        }
        return true;
      }).map(item => {
        if (typeof item === 'string') {
          return item;
        }
        item = item ?? {};
        return item.name;
      }).filter(it => it != null);
      this.fieldFilterTranslations = {};
      const forbiddenFieldList = this.getAcl().getScopeForbiddenFieldList(this.entityType) || [];
      this.wait(new Promise(resolve => {
        this.getHelper().layoutManager.get(this.entityType, this.filtersLayoutName, list => {
          this.fieldFilterList = [];
          (list ?? []).forEach(field => {
            if (forbiddenFieldList.includes(field)) {
              return;
            }
            this.fieldFilterList.push(field);
            this.fieldFilterTranslations[field] = this.translate(field, 'fields', this.entityType);
          });
          resolve(undefined);
        });
      }));
      this.setupPresetFilters();
      if (this.getMetadata().get(['scopes', this.entityType, 'stream'])) {
        this.boolFilterList.push('followed');
      }
      if (this.getMetadata().get(`scopes.${this.entityType}.collaborators`) && !this.getUser().isPortal()) {
        this.boolFilterList.push('shared');
      }
      this.loadSearchData();
      if (this.hasAdvancedFilter()) {
        this.isSearchedWithAdvancedFilter = true;
      }
      if (this.presetName) {
        let hasPresetListed = false;
        for (const i in this.presetFilterList) {
          const item = this.presetFilterList[i] || {};
          const name = typeof item === 'string' ? item : item.name;
          if (name === this.presetName) {
            hasPresetListed = true;
            break;
          }
        }
        if (!hasPresetListed) {
          this.presetFilterList.push(this.presetName);
        }
      }
      this.model = this.collection.prepareModel();
      this.model.clear();
      this.createFilters();
      this.setupViewModeDataList();
      this.listenTo(this.collection, 'order-changed', () => {
        this.controlResetButtonVisibility();
      });
      this.wait(this.getHelper().processSetupHandlers(this, 'record/search'));
      this.boolFiltersView = new BoolFiltersView({
        listProvider: () => {
          return this.boolFilterList.filter(it => this.bool?.[it]).map(it => {
            return {
              name: it,
              label: this.translate(it, 'boolFilters', this.entityType)
            };
          });
        }
      });
      this.assignView('boolFilters', this.boolFiltersView);
    }
    setupEventHandlers() {
      this.addHandler('keydown', 'input[data-name="textFilter"]', e => {
        if (!(e instanceof KeyboardEvent)) {
          throw new Error();
        }
        const key = _utils.default.getKeyFromKeyEvent(e);
        if (e.key === 'Enter' || key === 'Enter' || key === 'Control+Enter') {
          this.search();
          this.hideApplyFiltersButton();
        }
      });
      this.addHandler('focus', 'input[data-name="textFilter"]', (_, target) => {
        target.select();
      });
      this.addHandler('click', '.advanced-filters-apply-container a[data-action="applyFilters"]', () => {
        this.search();
        this.hideApplyFiltersButton();
        this.element.querySelector('button.search')?.focus();
      });
      this.addHandler('click', 'button[data-action="search"]', () => {
        this.search();
        this.hideApplyFiltersButton();
      });
      this.addHandler('click', 'a[data-action="addFilter"]', (_, target) => {
        const name = target.dataset.name;
        target?.closest('li')?.classList.add('hidden');
        this.addFilter(name);
      });
      this.addHandler('click', '.advanced-filters a.remove-filter', (_, target) => {
        const name = target.dataset.name;
        this.removeFilter(name);
      });
      this.addActionHandler('reset', () => this.resetFilters());
      this.addActionHandler('refresh', () => this.refresh());
      this.addActionHandler('selectPreset', (_, target) => {
        const presetName = target.dataset.name || null;
        this.selectPreset(presetName);
      });
      this.addHandler('click', '.dropdown-menu a[data-action="savePreset"]', () => this.savePresetHandler());
      this.addHandler('click', '.dropdown-menu a[data-action="removePreset"]', async () => {
        await this.confirm({
          message: this.translate('confirmation', 'messages')
        });
        this.removePreset(this.presetName);
      });
      this.addHandler('change', '.search-row ul.filter-menu input[data-role="boolFilterCheckbox"]', e => {
        e.stopPropagation();
        this.search();
        this.manageLabels();
        this.boolFiltersView.reRender();
      });
      this.addActionHandler('switchViewMode', (_, target) => {
        const mode = target.dataset.name;
        if (mode === this.viewMode) {
          return;
        }
        this._setViewMode(mode, false, true);
      });
      this.addHandler('keyup', 'input.field-filter-quick-search-input', (_, target) => {
        this.processFieldFilterQuickSearch(target.value);
      });
      this.addHandler('keydown', 'input.field-filter-quick-search-input', e => {
        if (!(e instanceof KeyboardEvent)) {
          return;
        }
        if (e.code === 'Enter') {
          this.addFirstFieldFilter();
          return;
        }
        if (e.code === 'Escape') {
          this.closeAddFieldDropdown();
        }
      });
    }
    setupPresetFilters() {
      if (this.primaryFiltersDisabled) {
        this.presetFilterList = [];
        return;
      }
      const filterList = this.options.filterList || this.getMetadata().get(['clientDefs', this.scope, 'filterList']) || [];
      this.presetFilterList = filterList.filter(item => {
        if (typeof item === 'string') {
          return true;
        }
        item = item || {};
        if (item.aux) {
          return false;
        }
        if (item.inPortalDisabled && this.getUser().isPortal()) {
          return false;
        }
        if (item.isPortalOnly && !this.getUser().isPortal()) {
          return false;
        }
        if (item.accessDataList) {
          if (!_utils.default.checkAccessDataList(item.accessDataList, this.getAcl(), this.getUser())) {
            return false;
          }
        }
        return true;
      });
      if (this.getMetadata().get(`scopes.${this.scope}.stars`)) {
        this.presetFilterList.unshift({
          name: 'starred'
        });
      }
      const presets = (this.getPreferences().get('presetFilters') ?? {})[this.scope] ?? [];
      presets.forEach(item => {
        this.presetFilterList.push(item);
      });
    }
    setupViewModeDataList() {
      if (!this.viewModeList) {
        return [];
      }
      const list = [];
      this.viewModeList.forEach(item => {
        const o = {
          name: item,
          title: this.translate(item, 'listViewModes'),
          iconClass: this.viewModeIconClassMap[item] ?? null
        };
        list.push(o);
      });
      this.viewModeDataList = list;
    }

    /**
     * Set a view mode.
     */
    setViewMode(mode) {
      this._setViewMode(mode);
    }
    _setViewMode(mode, preventLoop, toTriggerEvent) {
      this.viewMode = mode;
      if (this.isRendered()) {
        this.$el.find('[data-action="switchViewMode"]').removeClass('active');
        this.$el.find(`[data-action="switchViewMode"][data-name="${mode}"]`).addClass('active');
      } else if (this.isBeingRendered() && !preventLoop) {
        this.once('after:render', () => {
          this._setViewMode(mode, true);
        });
      }
      this.collection.offset = 0;
      if (toTriggerEvent) {
        this.trigger('change-view-mode', mode);
      }
    }
    hasLeftDropdown() {
      if (this.primaryFiltersDisabled && !this.boolFilterList.length) {
        return false;
      }
      return !!(this.presetFilterList.length || this.boolFilterList.length || Object.keys(this.advanced || {}).length);
    }
    handleLeftDropdownVisibility() {
      if (this.hasLeftDropdown()) {
        this.leftDropdownElement?.classList.remove('hidden');
      } else {
        this.leftDropdownElement?.classList.add('hidden');
      }
    }
    createFilters(callback) {
      let i = 0;
      const count = Object.keys(this.advanced || {}).length;
      if (count === 0) {
        if (typeof callback === 'function') {
          callback();
        }
      }
      for (const field in this.advanced) {
        this.createFilter(field, this.advanced[field], () => {
          i++;
          if (i === count) {
            if (typeof callback === 'function') {
              callback();
            }
          }
        });
      }
    }
    removeFilter(name) {
      this.element.querySelector(`ul.filter-list li[data-name="${name}"]`)?.classList.remove('hidden');
      const container = this.getView(`filter-${name}`)?.element?.closest('div.filter');
      this.clearView(`filter-${name}`);
      container?.remove();
      delete this.advanced[name];
      this.presetName = this.primary;
      this.updateAddFilterButton();
      this.fetch();
      this.updateSearch();
      this.manageLabels();
      this.handleLeftDropdownVisibility();
      this.controlResetButtonVisibility();
      if (this.isSearchedWithAdvancedFilter) {
        this.hasAdvancedFilter() ? this.showApplyFiltersButton() : this.showResetFiltersButton();
        this.applyFiltersElement.focus();
        return;
      }
      if (!this.hasAdvancedFilter()) {
        this.hideApplyFiltersButton();
      }
    }
    addFilter(name) {
      this.advanced[name] = {};
      this.presetName = this.primary;
      this.createFilter(name, {}, view => {
        view.populateDefaults();
        this.fetch();
        this.updateSearch();
        if (view.getFieldView()?.initialSearchIsNotIdle) {
          this.showApplyFiltersButton();
        }
      });
      this.updateAddFilterButton();
      this.handleLeftDropdownVisibility();
      this.manageLabels();
      this.controlResetButtonVisibility();
    }
    refresh() {
      _ui.default.notifyWait();
      this.collection.abortLastFetch();
      this.collection.reset();
      this.collection.fetch().then(() => {
        _ui.default.notify(false);
      });
    }
    selectPreset(presetName, forceClearAdvancedFilters) {
      const wasPreset = !(this.primary === this.presetName);
      this.presetName = presetName;
      const advanced = this.getPresetData();
      this.primary = this.getPrimaryFilterName();
      const isPreset = !(this.primary === this.presetName);
      if (forceClearAdvancedFilters || wasPreset || isPreset || Object.keys(advanced).length) {
        this.removeFilters();
        this.advanced = advanced;
      }
      this.updateSearch();
      this.manageLabels();
      this.createFilters(async () => {
        await this.reRender();
        this.element.querySelector('.filters-button')?.focus({
          preventScroll: true
        });
      });
      this.updateCollection();
    }
    removeFilters() {
      this.advancedFiltersPanelElement.innerHTML = '';
      for (const name in this.advanced) {
        this.clearView('filter-' + name);
      }
    }
    resetFilters() {
      this.trigger('reset');
      this.collection.resetOrderToDefault();
      this.textFilter = '';
      this.selectPreset(this.presetName, true);
      this.hideApplyFiltersButton();
      this.trigger('update-ui');
    }
    savePreset(name) {
      const id = 'f' + Math.floor(Math.random() * 1000001).toString();
      this.fetch();
      this.updateSearch();
      const presetFilters = this.getPreferences().get('presetFilters') || {};
      if (!(this.scope in presetFilters)) {
        presetFilters[this.scope] = [];
      }
      const data = {
        id: id,
        name: id,
        label: name,
        data: this.advanced,
        primary: this.primary
      };
      presetFilters[this.scope].push(data);
      this.presetFilterList.push(data);
      this.getPreferences().once('sync', () => {
        this.getPreferences().trigger('update');
        this.updateSearch();
      });
      this.getPreferences().save({
        'presetFilters': presetFilters
      }, {
        patch: true
      });
      this.presetName = id;
    }
    removePreset(id) {
      const presetFilters = this.getPreferences().get('presetFilters') || {};
      if (!(this.scope in presetFilters)) {
        presetFilters[this.scope] = [];
      }
      let list;
      list = presetFilters[this.scope];
      list.forEach((item, i) => {
        if (item.id === id) {
          list.splice(i, 1);
        }
      });
      list = this.presetFilterList;
      list.forEach((item, i) => {
        if (item.id === id) {
          list.splice(i, 1);
        }
      });
      this.getPreferences().set('presetFilters', presetFilters);
      this.getPreferences().save({
        patch: true
      });
      this.getPreferences().trigger('update');
      this.presetName = this.primary;
      this.advanced = {};
      this.removeFilters();
      this.render();
      this.updateSearch();
      this.updateCollection();
    }
    updateAddFilterButton() {
      const noFields = !Array.from(this.filterListElement?.children ?? []).some(li => {
        return !li.classList.contains('hidden') && !li.classList.contains('dropdown-header') && !li.classList.contains('quick-search-list-item');
      });
      if (noFields) {
        this.addFilterButtonElement?.classList.add('disabled');
      } else {
        this.addFilterButtonElement?.classList.remove('disabled');
      }
      this.trigger('update-ui');
    }
    afterRender() {
      this.filtersLabel = this.element.querySelector('.search-row span.filters-label');
      this.applyFiltersContainer = this.element.querySelector('.advanced-filters-apply-container');
      this.applyFiltersElement = this.applyFiltersContainer.querySelector('[data-action="applyFilters"]');
      this.filtersButton = this.element.querySelector('.search-row button.filters-button');
      this.leftDropdownElement = this.element.querySelector('div.search-row div.left-dropdown');
      this.resetButtonElement = this.element.querySelector('[data-action="reset"]');
      this.filterListElement = this.element.querySelector('ul.filter-list');
      this.fieldQuickSearchInput = this.filterListElement?.querySelector('input.field-filter-quick-search-input') ?? null;
      this.addFilterButtonElement = this.element.querySelector('button.add-filter-button');
      this.textFilterInputElement = this.element.querySelector('input.text-filter');
      this.updateAddFilterButton();
      this.advancedFiltersPanelElement = this.element.querySelector('.advanced-filters');
      this.manageLabels();
      this.controlResetButtonVisibility();
      this.initQuickSearchUi();
      this.initTextSearchAutocomplete();
    }
    initTextSearchAutocomplete() {
      if (this.textSearchStoringDisabled || !this.textFilterInputElement) {
        return;
      }
      const autocomplete = new _autocomplete.default(this.textFilterInputElement, {
        triggerSelectOnValidInput: false,
        focusOnSelect: true,
        onSelect: () => {
          setTimeout(() => autocomplete.hide(), 1);
        },
        lookupFunction: query => {
          return Promise.resolve(this.storedTextSearchHelper.match(query, this.autocompleteLimit).map(item => ({
            value: item
          })));
        },
        formatResult: item => {
          // @todo Refactor.
          return $('<span>').append($('<a>').attr('data-action', 'clearStoredTextSearch').attr('role', 'button').attr('data-value', item.value).attr('title', this.translate('Remove')).html('<span class="fas fa-times fa-sm"></span>').addClass('pull-right text-soft'), $('<span>').text(item.value)).get(0).innerHTML;
        },
        beforeRender: container => {
          // @todo Refactor.
          const $container = $(container);
          $container.addClass('text-search-suggestions');
          $container.find('a[data-action="clearStoredTextSearch"]').on('click', e => {
            e.stopPropagation();
            e.preventDefault();
            const text = e.currentTarget.getAttribute('data-value');
            this.storedTextSearchHelper?.remove(text);
            autocomplete.hide();
            // 200 is hardcoded in autocomplete lib.

            setTimeout(() => {
              if (this.textFilterInputElement && document.activeElement === this.textFilterInputElement) {
                $(this.textFilterInputElement).triggerHandler('focus.autocomplete');
                return;
              }
              this.textFilterInputElement?.focus();
            }, 201);
          });
        }
      });
      this.once('render remove', () => autocomplete.dispose());
    }
    initQuickSearchUi() {
      if (!this.addFilterButtonElement) {
        return;
      }
      const parent = this.addFilterButtonElement.parentElement;

      // @ts-ignore
      $(parent).on('show.bs.dropdown', () => {
        setTimeout(() => {
          if (!this.fieldQuickSearchInput) {
            return;
          }
          this.fieldQuickSearchInput.focus();
          const width = this.fieldQuickSearchInput?.offsetWidth;
          this.fieldQuickSearchInput.style.minWidth = width.toString() + 'px';
        }, 1);
      });

      // @ts-ignore
      $(parent).on('hide.bs.dropdown', () => {
        this.resetFieldFilterQuickSearch();
        if (this.fieldQuickSearchInput) {
          this.fieldQuickSearchInput.style.minWidth = '';
        }
      });
    }
    manageLabels() {
      this.element.querySelectorAll('ul.dropdown-menu > li.preset-control').forEach(li => li.classList.add('hidden'));
      this.currentFilterLabelList = [];
      this.managePresetFilters();
      if (!this.filtersLabel) {
        return;
      }
      this.filtersLabel.innerHTML = this.currentFilterLabelList.map(it => this.getHelper().escapeString(it)).join(' &middot; ');
    }
    toShowResetButton() {
      if (this.textFilter) {
        return true;
      }
      const presetName = this.presetName || null;
      const primary = this.primary;
      if (!presetName || presetName === primary) {
        if (Object.keys(this.advanced).length) {
          return true;
        }
      }
      if (this.collection.orderBy !== this.collection.defaultOrderBy || this.collection.order !== this.collection.defaultOrder) {
        return true;
      }
      return false;
    }
    controlResetButtonVisibility() {
      if (!this.resetButtonElement) {
        return;
      }
      if (this.toShowResetButton()) {
        this.resetButtonElement.style.visibility = 'visible';
        return;
      }
      this.resetButtonElement.style.visibility = 'hidden';
    }
    managePresetFilters() {
      let presetName = this.presetName || null;
      const primary = this.primary;
      this.$el.find('ul.filter-menu a.preset span').remove();
      let filterLabel = this.translate('all', 'presetFilters', this.entityType);
      let filterStyle = 'default';
      if (!presetName && primary) {
        presetName = primary;
      }
      if (presetName && presetName !== primary) {
        this.advancedFiltersPanelElement.classList.add('hidden');
        let label = null;
        let style = 'default';
        let id = null;
        this.presetFilterList.forEach(item => {
          if (typeof item !== 'string' && item.name === presetName) {
            label = item.label || false;
            style = item.style || 'default';
            id = item.id;
          }
        });
        label = label || this.translate(this.presetName, 'presetFilters', this.entityType);
        filterLabel = label;
        filterStyle = style;
        if (id) {
          this.$el.find('ul.dropdown-menu > li.divider.preset-control').removeClass('hidden');
          this.$el.find('ul.dropdown-menu > li.preset-control.remove-preset').removeClass('hidden');
        }
      } else {
        this.advancedFiltersPanelElement.classList.remove('hidden');
        if (Object.keys(this.advanced).length !== 0) {
          if (!this.disableSavePreset) {
            this.$el.find('ul.dropdown-menu > li.divider.preset-control').removeClass('hidden');
            this.$el.find('ul.dropdown-menu > li.preset-control.save-preset').removeClass('hidden');
            this.$el.find('ul.dropdown-menu > li.preset-control.remove-preset').addClass('hidden');
          }
        }
        if (primary) {
          const label = this.translate(primary, 'presetFilters', this.entityType);
          const style = this.getPrimaryFilterStyle();
          filterLabel = label;
          filterStyle = style;
        }
      }
      this.currentFilterLabelList.push(filterLabel);
      this.filtersButton.classList.remove(...['text-primary', 'text-danger', 'text-success', 'text-info', 'text-warning']);
      if (filterStyle !== 'default') {
        this.filtersButton.classList.add(`text-${filterStyle}`);
      }
      presetName = presetName || '';
      this.$el.find('ul.filter-menu a.preset[data-name="' + presetName + '"]').prepend('<span class="fas fa-check check-icon pull-right"></span>');
    }
    search() {
      this.fetch();
      this.updateSearch();
      this.updateCollection();
      this.controlResetButtonVisibility();
      this.storeTextSearch();
      this.isSearchedWithAdvancedFilter = this.hasAdvancedFilter();
    }
    hasAdvancedFilter() {
      return Object.keys(this.advanced).length > 0;
    }
    getFilterDataList() {
      const list = [];
      for (const field in this.advanced) {
        list.push({
          key: `filter-${field}`,
          name: field
        });
      }
      return list;
    }
    async updateCollection() {
      this.collection.abortLastFetch();
      this.collection.reset();
      this.collection.where = this.searchManager.getWhere();
      this.collection.offset = 0;
      _ui.default.notifyWait();
      await this.collection.fetch();
      _ui.default.notify(false);
    }
    getPresetFilterList() {
      const output = [];
      this.presetFilterList.forEach(item => {
        if (typeof item == 'string') {
          item = {
            name: item
          };
        }
        output.push(item);
      });
      return output;
    }
    getPresetData() {
      let data = {};
      this.getPresetFilterList().forEach(item => {
        if (item.name === this.presetName) {
          data = _utils.default.clone(item.data || {});
        }
      });
      return data;
    }
    getPrimaryFilterName() {
      let primaryFilterName = null;
      this.getPresetFilterList().forEach(item => {
        if (item.name !== this.presetName) {
          return;
        }
        if (!('data' in item)) {
          primaryFilterName = item.name;
        } else if (item.primary) {
          primaryFilterName = item.primary;
        }
      });
      return primaryFilterName;
    }
    getPrimaryFilterStyle() {
      let style = null;
      this.getPresetFilterList().forEach(item => {
        if (item.name === this.primary) {
          style = item.style || 'default';
        }
      });
      return style;
    }
    loadSearchData() {
      const searchData = this.searchManager.get();
      this.textFilter = searchData.textFilter ?? '';
      if ('presetName' in searchData) {
        this.presetName = searchData.presetName ?? null;
      }
      let primaryIsSet = false;
      if ('primary' in searchData) {
        this.primary = searchData.primary ?? null;
        if (!this.presetName) {
          this.presetName = this.primary;
        }
        primaryIsSet = true;
      }
      if (this.presetName) {
        this.advanced = _underscore.default.extend(_utils.default.clone(this.getPresetData()), searchData.advanced);
        if (!primaryIsSet) {
          this.primary = this.getPrimaryFilterName();
        }
      } else {
        this.advanced = _utils.default.clone(searchData.advanced ?? {});
      }
      this.bool = searchData.bool ?? null;
    }
    async createFilter(name, params, callback, noRender) {
      params = params || {};
      let rendered = false;
      if (this.isRendered()) {
        rendered = true;
        this.advancedFiltersPanelElement.append((() => {
          const div = document.createElement('div');
          div.dataset.name = name;
          div.className = `filter filter-${name}`;
          return div;
        })());
      }
      const view = new _filter.default({
        name: name,
        model: this.model,
        params: params
      });
      await this.assignView(`filter-${name}`, view, `.filter[data-name="${name}"]`);
      if (typeof callback === 'function') {
        view.once('after:render', () => callback(view));
      }
      if (rendered && !noRender) {
        view.render().then(() => {});
      }
      this.listenTo(view, 'change', () => {
        let toShowApply = this.isSearchedWithAdvancedFilter;
        if (!toShowApply) {
          const data = view.getFieldView()?.fetchSearch();
          if (data) {
            toShowApply = true;
          }
        }
        if (!toShowApply) {
          return;
        }
        this.showApplyFiltersButton();
      });
      this.listenTo(view, 'search', () => {
        this.search();
        this.hideApplyFiltersButton();
      });
    }
    fetch() {
      let value = this.textFilterInputElement?.value ?? '';
      value = value.trim();
      this.textFilter = value;
      this.bool = {};
      this.boolFilterList.forEach(name => {
        this.bool[name] = this.element.querySelector(`input[data-name="${name}"][data-role="boolFilterCheckbox"]`)?.checked == true;
      });
      for (const field in this.advanced) {
        const view = this.getView(`filter-${field}`)?.getView('field');
        if (!view) {
          continue;
        }
        this.advanced[field] = view.fetchSearch();
        view.setSearchParams(_utils.default.clone(this.advanced[field] ?? {}));
      }
    }
    updateSearch() {
      this.searchManager.set({
        textFilter: this.textFilter,
        advanced: this.advanced,
        bool: this.bool ?? {},
        presetName: this.presetName ?? null,
        primary: this.primary
      });
    }
    getFilterFieldDataList() {
      const defs = [];
      for (const field of this.fieldFilterList) {
        const o = {
          name: field,
          checked: field in this.advanced,
          label: this.fieldFilterTranslations[field] || field
        };
        defs.push(o);
      }
      return defs;
    }
    showResetFiltersButton() {
      this.toShowApplyFiltersButton = true;
      this.toShowResetFiltersText = true;
      this.applyFiltersContainer.classList.remove('hidden');
      this.applyFiltersContainer.querySelector('.text-apply')?.classList.add('hidden');
      this.applyFiltersContainer.querySelector('.text-reset')?.classList.remove('hidden');
    }
    showApplyFiltersButton() {
      this.toShowApplyFiltersButton = true;
      this.toShowResetFiltersText = false;
      this.applyFiltersContainer.classList.remove('hidden');
      this.applyFiltersContainer.querySelector('.text-reset')?.classList.add('hidden');
      this.applyFiltersContainer.querySelector('.text-apply')?.classList.remove('hidden');
    }
    hideApplyFiltersButton() {
      this.toShowApplyFiltersButton = false;
      this.toShowResetFiltersText = false;
      this.applyFiltersContainer.classList.add('hidden');
    }
    selectPreviousPreset() {
      const list = _utils.default.clone(this.getPresetFilterList());
      list.unshift({
        name: null
      });
      if (list.length === 1) {
        return;
      }
      const index = list.findIndex(item => item.name === this.presetName) - 1;
      if (index < 0) {
        return;
      }
      const preset = list[index];
      this.selectPreset(preset.name);
    }
    selectNextPreset() {
      const list = _utils.default.clone(this.getPresetFilterList());
      list.unshift({
        name: null
      });
      if (list.length === 1) {
        return;
      }
      const index = list.findIndex(item => item.name === this.presetName) + 1;
      if (index >= list.length) {
        return;
      }
      const preset = list[index];
      this.selectPreset(preset.name);
    }
    processFieldFilterQuickSearch(text) {
      text = text.trim();
      text = text.toLowerCase();
      const lis = this.filterListElement.querySelectorAll('li.filter-item');
      if (text === '') {
        lis.forEach(element => element.classList.remove('search-hidden'));
        return;
      }
      lis.forEach(element => element.classList.add('search-hidden'));
      this.fieldFilterList.forEach(field => {
        let label = this.fieldFilterTranslations[field] || field;
        label = label.toLowerCase();
        const wordList = label.split(' ');
        let matched = label.indexOf(text) === 0;
        if (!matched) {
          matched = wordList.filter(word => word.length > 3 && word.indexOf(text) === 0).length > 0;
        }
        if (matched) {
          Array.from(lis).filter(li => li.dataset.name === field).forEach(li => li.classList.remove('search-hidden'));
        }
      });
    }
    resetFieldFilterQuickSearch() {
      if (!this.fieldQuickSearchInput) {
        return;
      }
      this.fieldQuickSearchInput.value = '';
      this.filterListElement?.querySelectorAll('li.filter-item').forEach(li => li.classList.remove('search-hidden'));
    }
    addFirstFieldFilter() {
      const first = this.filterListElement?.querySelectorAll('li.filter-item:not(.hidden):not(.search-hidden)')[0] ?? null;
      if (!first) {
        return;
      }
      const name = first.dataset.name;
      first.classList.add('hidden');
      this.closeAddFieldDropdown();
      this.addFilter(name);
      this.resetFieldFilterQuickSearch();
    }
    closeAddFieldDropdown() {
      if (!this.addFilterButtonElement) {
        return;
      }
      const dropdown = this.addFilterButtonElement.parentElement?.querySelector('[data-toggle="dropdown"]');
      if (!dropdown) {
        return;
      }

      // @ts-ignore
      $(dropdown).dropdown('toggle');
    }
    storeTextSearch() {
      if (!this.textFilter) {
        return;
      }
      if (this.textSearchStoringDisabled) {
        return;
      }
      this.storedTextSearchHelper.store(this.textFilter);
    }
    async savePresetHandler() {
      const view = new _saveFilters.default();
      await this.assignView('savePreset', view);
      this.listenToOnce(view, 'save', name => {
        this.savePreset(name);
        view.close();
        this.removeFilters();
        this.createFilters(() => this.render());
      });
      await view.render();
    }
  }
  var _default = _exports.default = SearchView;
  class BoolFiltersView extends _view.default {
    useVirtualDom = true;
    content() {
      const elements = this.options.listProvider().map(it => {
        return (0, _bullbone.h)('span', {
          props: {
            className: 'label label-default label-state'
          },
          dataset: {
            name: it.label
          }
        }, it.label);
      });
      return (0, _bullbone.fragment)(elements);
    }
  }
});
//# sourceMappingURL=search.js.map ;