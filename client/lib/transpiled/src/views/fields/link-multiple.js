define("views/fields/link-multiple", ["exports", "views/fields/base", "helpers/record-modal", "ui/autocomplete", "helpers/field/cascade-links", "ajax", "ui"], function (_exports, _base, _recordModal, _autocomplete, _cascadeLinks, _ajax, _ui) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _base = _interopRequireDefault(_base);
  _recordModal = _interopRequireDefault(_recordModal);
  _autocomplete = _interopRequireDefault(_autocomplete);
  _cascadeLinks = _interopRequireDefault(_cascadeLinks);
  _ajax = _interopRequireDefault(_ajax);
  _ui = _interopRequireDefault(_ui);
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
   * Options.
   */

  /**
   * A link-multiple field (for has-many relations).
   *
   */
  class LinkMultipleFieldView extends _base.default {
    type = 'linkMultiple';
    listTemplate = 'fields/link-multiple/list';
    detailTemplate = 'fields/link-multiple/detail';
    editTemplate = 'fields/link-multiple/edit';
    searchTemplate = 'fields/link-multiple/search';

    // noinspection JSUnusedGlobalSymbols
    listLinkTemplateContent = `
        {{#if value}}
            <a
                href="#{{scope}}/view/{{model.id}}"
                class="link"
                data-id="{{model.id}}"
            >{{{value}}}</a>
        {{/if}}
    `;
    validations = ['required', 'maxCount'];

    /**
     * A name-hash attribute name.
     */

    /**
     * A IDs attribute name.
     */

    nameHash = null;
    ids = null;

    /**
     * A foreign entity type.
     */

    /**
     * Autocomplete disabled.
     */
    autocompleteDisabled = false;

    /**
     * A select-record view.
     */
    selectRecordsView = 'views/modals/select-records';

    /**
     * Create disabled.
     */
    createDisabled = false;

    /**
     * Force create button even is disabled in clientDefs > relationshipPanels.
     */
    forceCreateButton = false;

    /**
     * To display the create button.
     */
    createButton = false;
    sortable = false;

    /**
     * A search type list.
     */
    searchTypeList = ['anyOf', 'isEmpty', 'isNotEmpty', 'noneOf', 'allOf'];

    /**
     * A primary filter list that will be available when selecting a record.
     */
    selectFilterList = null;

    /**
     * A select bool filter list.
     */
    selectBoolFilterList = null;

    /**
     * A select primary filter.
     */
    selectPrimaryFilterName = null;

    /**
     * An autocomplete max record number.
     */
    autocompleteMaxCount = null;

    /**
     * Trigger autocomplete on empty input.
     */
    autocompleteOnEmpty = false;

    /**
     * Select all attributes.
     */
    forceSelectAllAttributes = false;
    iconHtml = '';

    /**
     * A link element class name. Applicable in the detail mode.
     *
     * @protected
     * @since 9.1.6
     */

    /**
     * Panel definitions.
     */

    mandatorySelectAttributeList = null;
    data() {
      const ids = this.model.get(this.idsName);
      const createButton = this.createButton && (!this.createDisabled || this.forceCreateButton);
      return {
        ...super.data(),
        idValues: this.model.get(this.idsName),
        idValuesString: ids ? ids.join(',') : '',
        nameHash: this.model.get(this.nameHashName),
        foreignScope: this.foreignScope,
        valueIsSet: this.model.has(this.idsName),
        createButton: createButton
      };
    }

    /**
     * Get advanced filters (field filters) to be applied when select a record.
     * Can be extended.
     */
    getSelectFilters() {
      return null;
    }

    /**
     * Get a select bool filter list. Applied when select a record.
     * Can be extended.
     */
    getSelectBoolFilterList() {
      return this.selectBoolFilterList;
    }

    /**
     * Get a select primary filter. Applied when select a record.
     * Can be extended.
     */
    getSelectPrimaryFilterName() {
      return this.selectPrimaryFilterName;
    }

    /**
     * Get a primary filter list that will be available when selecting a record.
     * Can be extended.
     */
    getSelectFilterList() {
      return this.selectFilterList;
    }

    /**
     * Attributes to pass to a model when creating a new record.
     * Can be extended.
     */
    getCreateAttributes() {
      const attributeMap = this.panelDefs.createAttributeMap ?? {};
      const attributes = {};
      Object.keys(attributeMap).forEach(attr => attributes[attributeMap[attr]] = this.model.get(attr));
      return {
        ...attributes,
        ...this._getCascadingCreateAttributes()
      };
    }
    setup() {
      this.addHandler('auxclick', 'a[href]:not([role="button"])', (e, target) => {
        this.onAuxClickLink(e, target);
      });
      this.nameHashName = this.name + 'Names';
      this.idsName = this.name + 'Ids';
      this.foreignScope = this.options.foreignScope || this.foreignScope || this.params.entity || this.model.getFieldParam(this.name, 'entity') || this.model.getLinkParam(this.name, 'entity');
      if ('createDisabled' in this.options) {
        this.createDisabled = this.options.createDisabled;
      }
      if (this.isSearchMode()) {
        const nameHash = this.getSearchParamsData().nameHash ?? this.searchParams?.nameHash ?? {};
        const idList = this.getSearchParamsData().idList ?? this.searchParams?.value ?? [];
        this.nameHash = Espo.Utils.clone(nameHash);
        this.ids = Espo.Utils.clone(idList);
      } else {
        this.copyValuesFromModel();
      }
      this.listenTo(this.model, 'change:' + this.idsName, () => {
        this.copyValuesFromModel();
      });
      this.sortable = this.sortable || this.params.sortable || false;
      this.iconHtml = this.getHelper().getScopeColorIconHtml(this.foreignScope);
      if (!this.isListMode()) {
        this.addActionHandler('selectLink', () => this.actionSelect());
        this.addActionHandler('clearLink', (_, target) => this.actionDeleteLink(target.dataset.id));
      }
      this.autocompleteOnEmpty = this.params.autocompleteOnEmpty || this.autocompleteOnEmpty;
      this.createButton = this.params.createButton || this.createButton;
      if (this.createButton && !this.getAcl().checkScope(this.foreignScope, 'create')) {
        this.createButton = false;
      }
      if (this.createButton) {
        this.addActionHandler('createLink', () => this.actionCreateLink());
      }
      if (this.entityType) {
        this.panelDefs = this.getMetadata().get(`clientDefs.${this.entityType}.relationshipPanels.${this.name}`) ?? {};
      } else {
        this.panelDefs = {};
      }
    }
    actionDeleteLink(id) {
      this.deleteLink(id);

      // noinspection JSUnresolvedReference
      this.$element?.get(0)?.focus({
        preventScroll: true
      });

      // Timeout prevents autocomplete from disappearing.
      setTimeout(() => {
        // noinspection JSUnresolvedReference
        this.$element?.get(0)?.focus({
          preventScroll: true
        });
      }, 140);
    }

    /**
     * Copy values from a model to view properties.
     */
    copyValuesFromModel() {
      this.ids = Espo.Utils.clone(this.model.get(this.idsName) ?? []);
      this.nameHash = Espo.Utils.clone(this.model.get(this.nameHashName) || {});
    }

    /**
     * Handle a search type.
     *
     * @param type A type.
     */
    handleSearchType(type) {
      if (['anyOf', 'noneOf', 'allOf'].includes(type)) {
        this.$el.find('div.link-group-container').removeClass('hidden');
      } else {
        this.$el.find('div.link-group-container').addClass('hidden');
      }
    }
    setupSearch() {
      this.addHandler('change', 'select.search-type', (_, target) => {
        this.handleSearchType(target.value);
      });
    }

    /**
     * Get an autocomplete max record number. Can be extended.
     */
    getAutocompleteMaxCount() {
      if (this.autocompleteMaxCount) {
        return this.autocompleteMaxCount;
      }
      return this.getConfig().get('recordsPerPage');
    }

    // noinspection JSUnusedLocalSymbols
    /**
     * Compose an autocomplete URL. Can be extended.
     *
     * @param q query.
     */
    getAutocompleteUrl(q) {
      // noinspection BadExpressionStatementJS
      q;
      let url = this.foreignScope + '?&maxSize=' + this.getAutocompleteMaxCount();
      if (!this.forceSelectAllAttributes) {
        const mandatorySelectAttributeList = this.mandatorySelectAttributeList ?? this.panelDefs.selectMandatoryAttributeList;
        let select = ['id', 'name'];
        if (mandatorySelectAttributeList) {
          select = select.concat(mandatorySelectAttributeList);
        }
        url += '&select=' + select.join(',');
      }
      const notSelectedFilter = this.ids && this.ids.length ? {
        // Prefix to prevent conflict when the 'id' field is in filters.
        _id: {
          type: 'notIn',
          attribute: 'id',
          value: this.ids
        }
      } : {};
      return new Promise(async resolve => {
        const filters = await this._getSelectFilters();
        if (filters.bool) {
          url += '&' + $.param({
            boolFilterList: filters.bool
          });
        }
        if (filters.primary) {
          url += '&' + $.param({
            primaryFilter: filters.primary
          });
        }
        const advanced = {
          ...notSelectedFilter,
          ...(filters.advanced ?? {})
        };
        if (Object.keys(advanced).length) {
          url += '&' + $.param({
            where: advanced
          });
        }
        const orderBy = filters.orderBy || this.panelDefs.selectOrderBy;
        const orderDirection = filters.orderBy ? filters.order : this.panelDefs.selectOrderDirection;
        if (orderBy) {
          url += '&' + $.param({
            orderBy: orderBy,
            order: orderDirection || 'asc'
          });
        }
        resolve(url);
      });
    }
    afterRender() {
      if (this.isEditMode() || this.isSearchMode()) {
        this.$element = this.$el.find('input.main-element');
        if (!this.autocompleteDisabled) {
          let lastAjaxPromise;
          const autocomplete = new _autocomplete.default(this.$element?.get(0), {
            focusOnSelect: true,
            handleFocusMode: 3,
            autoSelectFirst: true,
            triggerSelectOnValidInput: false,
            forceHide: true,
            onSelect: item => {
              this.getModelFactory().create(this.foreignScope, model => {
                model.setMultiple(item.attributes);
                this.select([model]);
                this.$element?.val('');
                this.$element?.trigger('focus');
              });
            },
            lookupFunction: async query => {
              if (!this.autocompleteOnEmpty && query.length === 0) {
                const onEmptyPromise = this.getOnEmptyAutocomplete();
                if (onEmptyPromise) {
                  const list = await onEmptyPromise;
                  return this._transformAutocompleteResult({
                    list: list
                  });
                }
                return [];
              }
              const url = await this.getAutocompleteUrl(query);
              if (lastAjaxPromise && lastAjaxPromise.getReadyState() < 4) {
                lastAjaxPromise.abort();
              }
              lastAjaxPromise = _ajax.default.getRequest(url, {
                q: query
              });
              const response = await lastAjaxPromise;
              return response.list.map(item => ({
                value: item.name,
                attributes: item
              }));
            }
          });
          this.once('render remove', () => autocomplete.dispose());
        }
        this.renderLinks();
        if (this.isEditMode() && this.sortable) {
          // noinspection JSUnresolvedReference
          this.$el.find('.link-container').sortable({
            stop: () => {
              this.fetchFromDom();
              this.trigger('change');
            }
          });
        }
        if (this.isSearchMode()) {
          const type = this.$el.find('select.search-type').val();
          this.handleSearchType(type);
          this.$el.find('select.search-type').on('change', () => {
            this.trigger('change');
          });
        }
      }
    }

    /**
     * Render items.
     *
     * @protected
     */
    renderLinks() {
      (this.ids ?? []).forEach(id => {
        this.addLinkHtml(id, this.nameHash?.[id]);
      });
    }

    /**
     * Delete an item.
     *
     * @param id An ID.
     */
    deleteLink(id) {
      if (!this.nameHash) {
        throw new Error("No nameHash.");
      }
      this.trigger('delete-link', id);
      this.trigger(`delete-link:${id}`);
      this.deleteLinkHtml(id);
      const ids = this.ids;
      const index = ids.indexOf(id);
      if (index > -1) {
        ids.splice(index, 1);
      }
      delete this.nameHash[id];
      this.afterDeleteLink(id);
      this.trigger('change');
    }

    /**
     * Add an item.
     *
     * @param id An ID.
     * @param name A name.
     */
    addLink(id, name) {
      if (!this.ids || !this.nameHash) {
        throw new Error("No ids or nameHash.");
      }
      if (!this.ids.includes(id)) {
        this.ids.push(id);
        this.nameHash[id] = name;
        this.addLinkHtml(id, name);
        this.afterAddLink(id);
        this.trigger('add-link', id);
        this.trigger('add-link:' + id);
      }
      this.trigger('change');
    }

    /**
     * @param id An ID.
     */
    afterDeleteLink(id) {
      // noinspection BadExpressionStatementJS
      id;
    }

    /**
     * @param id An ID.
     */
    afterAddLink(id) {
      // noinspection BadExpressionStatementJS
      id;
    }

    /**
     * @param id An ID.
     */
    deleteLinkHtml(id) {
      this.$el.find(`.link-${id}`).remove();
    }

    /**
     * Add an item for edit mode.
     *
     * @param id An ID.
     * @param name A name.
     * @internal
     */
    addLinkHtml(id, name) {
      // Beware of XSS.

      name = name ?? id;
      const $container = this.$el.find('.link-container');
      const itemElement = this.prepareEditItemElement(id, name);
      $container.append(itemElement);
      return $(itemElement);
    }

    /**
     * @param id An ID.
     * @param name A name.
     * @return {HTMLElement}
     */
    prepareEditItemElement(id, name) {
      const item = document.createElement('div');
      item.classList.add('link-' + id);
      item.classList.add('list-group-item');
      item.dataset.id = id;
      item.append((() => {
        const a = document.createElement('a');
        a.role = 'button';
        a.tabIndex = 0;
        a.classList.add('pull-right');
        a.dataset.id = id;
        a.dataset.action = 'clearLink';
        a.append((() => {
          const span = document.createElement('span');
          span.classList.add('fas', 'fa-times');
          return span;
        })());
        return a;
      })());
      item.append((() => {
        const span = document.createElement('span');
        span.classList.add('text');
        span.textContent = name;
        return span;
      })());
      return item;
    }

    /**
     * @param id An ID.
     */
    getIconHtml(id) {
      // noinspection BadExpressionStatementJS
      id;
      return this.iconHtml;
    }

    /**
     * Get an item HTML for detail mode.
     *
     * @param id An ID.
     * @param name A name.
     */
    getDetailLinkHtml(id, name) {
      // Do not use the `html` method to avoid XSS.

      name = name ?? this.nameHash?.[id] ?? id;
      if (!name && id) {
        name = this.translate(this.foreignScope, 'scopeNames');
      }
      const iconHtml = this.isDetailMode() ? this.getIconHtml(id) : '';
      const $a = $('<a>').attr('href', this.getUrl(id)).attr('data-id', id).text(name);
      if (this.mode === this.MODE_LIST) {
        $a.addClass('text-default');
      } else {
        $a.addClass(this.linkClass ?? 'text-record');
      }
      if (iconHtml) {
        $a.prepend(iconHtml);
      }
      return $a.get(0)?.outerHTML;
    }

    /**
     * @param id An ID.
     */
    getUrl(id) {
      return `#${this.foreignScope}/view/${id}`;
    }
    getValueForDisplay() {
      if (!this.isDetailMode() && !this.isListMode()) {
        return null;
      }
      if (this.mode === this.MODE_LIST_LINK) {
        const div = document.createElement('div');
        (this.ids ?? []).forEach(id => {
          const itemDiv = document.createElement('div');
          itemDiv.classList.add('link-multiple-item');
          itemDiv.textContent = this.nameHash?.[id] ?? id;
          div.append(itemDiv);
        });
        return div.outerHTML;
      }
      const itemList = [];
      (this.ids ?? []).forEach(id => {
        itemList.push(this.getDetailLinkHtml(id));
      });
      if (!itemList.length) {
        return null;
      }
      return itemList.map(item => $('<div>').addClass('link-multiple-item').html(item).wrap('<div />').parent().html()).join('');
    }

    /** @inheritDoc */
    validateRequired() {
      if (!this.isRequired()) {
        return false;
      }
      const idList = this.model.get(this.idsName) || [];
      if (idList.length === 0) {
        const msg = this.translate('fieldIsRequired', 'messages').replace('{field}', this.getLabelText());
        this.showValidationMessage(msg);
        return true;
      }
      return false;
    }

    // noinspection JSUnusedGlobalSymbols
    validateMaxCount() {
      const maxCount = this.params.maxCount;
      if (!maxCount) {
        return false;
      }
      const idList = this.model.get(this.idsName) || [];
      if (idList.length === 0) {
        return false;
      }
      if (idList.length <= maxCount) {
        return false;
      }
      const msg = this.translate('fieldExceedsMaxCount', 'messages').replace('{field}', this.getLabelText()).replace('{maxCount}', maxCount.toString());
      this.showValidationMessage(msg);
      return true;
    }
    fetch() {
      const data = {};
      data[this.idsName] = Espo.Utils.clone(this.ids);
      data[this.nameHashName] = Espo.Utils.clone(this.nameHash);
      return data;
    }
    fetchFromDom() {
      this.ids = [];
      const items = this.element.querySelectorAll('.link-container > *');
      for (const item of items) {
        const id = item.dataset.id;
        if (!id) {
          return;
        }
        this.ids.push(id);
      }
    }
    fetchSearch() {
      const type = this.$el.find('select.search-type').val();
      const idList = this.ids ?? [];
      if (['anyOf', 'allOf', 'noneOf'].includes(type) && !idList.length) {
        return {
          type: 'isNotNull',
          attribute: 'id',
          data: {
            type: type
          }
        };
      }
      let data;
      if (type === 'anyOf') {
        data = {
          type: 'linkedWith',
          value: idList,
          data: {
            type: type,
            nameHash: this.nameHash
          }
        };
        return data;
      }
      if (type === 'allOf') {
        data = {
          type: 'linkedWithAll',
          value: idList,
          data: {
            type: type,
            nameHash: this.nameHash
          }
        };
        if (!idList.length) {
          data.value = null;
        }
        return data;
      }
      if (type === 'noneOf') {
        data = {
          type: 'notLinkedWith',
          value: idList,
          data: {
            type: type,
            nameHash: this.nameHash
          }
        };
        return data;
      }
      if (type === 'isEmpty') {
        data = {
          type: 'isNotLinked',
          data: {
            type: type
          }
        };
        return data;
      }
      if (type === 'isNotEmpty') {
        data = {
          type: 'isLinked',
          data: {
            type: type
          }
        };
        return data;
      }
      return null;
    }
    getSearchType() {
      return this.getSearchParamsData().type ?? this.searchParams?.typeFront ?? this.searchParams?.type ?? 'anyOf';
    }
    quickView(id) {
      const entityType = this.foreignScope;
      const helper = new _recordModal.default();
      helper.showDetail(this, {
        id: id,
        entityType: entityType
      });
    }
    async actionSelect() {
      _ui.default.notifyWait();
      const viewName = this.panelDefs.selectModalView ?? this.getMetadata().get(`clientDefs.${this.foreignScope}.modalViews.select`) ?? this.selectRecordsView;
      const mandatorySelectAttributeList = this.mandatorySelectAttributeList || this.panelDefs.selectMandatoryAttributeList;
      const createButton = this.isEditMode() && (!this.createDisabled && !this.panelDefs.createDisabled || this.forceCreateButton);
      const createAttributesProvider = createButton ? this.getCreateAttributesProvider() : null;
      const filters = await this._getSelectFilters();
      const orderBy = filters.orderBy || this.panelDefs.selectOrderBy;
      const orderDirection = filters.orderBy ? filters.order : this.panelDefs.selectOrderDirection;
      const options = {
        entityType: this.foreignScope,
        createButton: createButton,
        filters: filters.advanced,
        boolFilterList: filters.bool,
        primaryFilterName: filters.primary,
        filterList: this.getSelectFilterList(),
        multiple: true,
        mandatorySelectAttributeList: mandatorySelectAttributeList,
        forceSelectAllAttributes: this.forceSelectAllAttributes,
        createAttributesProvider: createAttributesProvider,
        layoutName: this.panelDefs.selectLayout,
        orderBy: orderBy,
        orderDirection: orderDirection,
        onSelect: models => {
          this.select(models);
        }
      };
      const view = await this.createView('modal', viewName, options);
      await view.render();
      _ui.default.notify();
    }
    getCreateAttributesProvider() {
      return () => {
        const attributes = this.getCreateAttributes() ?? {};
        if (!this.panelDefs.createHandler) {
          return Promise.resolve(attributes);
        }
        return new Promise(async resolve => {
          const handler = this.panelDefs.createHandler;
          const Handler = await Espo.loader.requirePromise(handler);
          const handlerInstance = new Handler(this.getHelper());
          const additionalAttributes = await handlerInstance.getAttributes(this.model, this.name);
          resolve({
            ...attributes,
            ...additionalAttributes
          });
        });
      };
    }

    /**
     * On records select.
     *
     * @since 8.0.4
     */
    select(models) {
      models.forEach(model => {
        this.addLink(model.id, model.attributes.name);
      });
    }
    _getSelectFilters() {
      const handler = this.panelDefs.selectHandler;
      const localBoolFilterList = this.getSelectBoolFilterList();
      if (!handler || this.isSearchMode()) {
        const boolFilterList = localBoolFilterList || this.panelDefs.selectBoolFilterList ? [...(localBoolFilterList ?? []), ...(this.panelDefs.selectBoolFilterList ?? [])] : undefined;
        const advanced = {
          ...(this.getSelectFilters() ?? {}),
          ...(!this.isSearchMode() ? this._getCascadingFilters() : {})
        };
        return Promise.resolve({
          primary: this.getSelectPrimaryFilterName() ?? this.panelDefs.selectPrimaryFilterName,
          bool: boolFilterList,
          advanced: advanced
        });
      }
      return new Promise(async resolve => {
        const Handler = await Espo.loader.requirePromise(handler);
        const filters = await new Handler(this.getHelper()).getFilters(this.model);
        const advanced = {
          ...(this.getSelectFilters() || {}),
          ...(filters.advanced || {}),
          ...this._getCascadingFilters()
        };
        const primaryFilter = this.getSelectPrimaryFilterName() || filters.primary || this.panelDefs.selectPrimaryFilterName;
        const boolFilterList = localBoolFilterList || filters.bool || this.panelDefs.selectBoolFilterList ? [...(localBoolFilterList ?? []), ...(filters.bool ?? []), ...(this.panelDefs.selectBoolFilterList ?? [])] : undefined;
        resolve({
          bool: boolFilterList,
          primary: primaryFilter,
          advanced: advanced
        });
      });
    }
    async actionCreateLink() {
      const helper = new _recordModal.default();
      const attributes = await this.getCreateAttributesProvider()();
      await helper.showCreate(this, {
        entityType: this.foreignScope,
        fullFormDisabled: true,
        attributes: attributes,
        afterSave: model => this.select([model])
      });
    }
    _transformAutocompleteResult(response) {
      const list = [];
      response.list.forEach(item => {
        list.push({
          id: item.id,
          name: item.name || item.id,
          data: item.id,
          value: item.name || item.id,
          attributes: item
        });
      });
      return list;
    }

    /**
     * Get an empty autocomplete result.
     */
    getOnEmptyAutocomplete() {
      return null;
    }
    _createCascadeLinksHelper() {
      const items = this.options.cascadingLogic?.items ?? [];
      if (!items.length) {
        return null;
      }
      if (!this.foreignScope) {
        return null;
      }
      return new _cascadeLinks.default({
        model: this.model,
        foreignEntityType: this.foreignScope,
        items: items
      });
    }
    _getCascadingFilters() {
      return this._createCascadeLinksHelper()?.prepareFilters() ?? {};
    }
    _getCascadingCreateAttributes() {
      return this._createCascadeLinksHelper()?.prepareCreateAttributes() ?? {};
    }
    onAuxClickLink(e, target) {
      if (!this.isReadMode()) {
        return;
      }
      const isCombination = e.button === 1 && (e.ctrlKey || e.metaKey);
      if (!isCombination) {
        return;
      }
      const id = target.dataset.id;
      if (!id) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      this.quickView(id);
    }
  }
  var _default = _exports.default = LinkMultipleFieldView;
});
//# sourceMappingURL=link-multiple.js.map ;