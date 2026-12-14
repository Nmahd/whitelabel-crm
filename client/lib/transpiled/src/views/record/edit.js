define("views/record/edit", ["exports", "views/record/detail", "ui"], function (_exports, _detail, _ui) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _detail = _interopRequireDefault(_detail);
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
   * An edit-record view. Used for create and edit.
   */
  class EditRecordView extends _detail.default {
    template = 'record/edit';
    type = 'edit';
    fieldsMode = 'edit';
    mode = 'edit';
    buttonList = [{
      name: 'save',
      label: 'Save',
      style: 'primary',
      title: 'Ctrl+Enter'
    }, {
      name: 'cancel',
      label: 'Cancel',
      title: 'Esc'
    }];
    dropdownItemList = [];
    sideView = 'views/record/edit-side';
    bottomView = 'views/record/edit-bottom';
    duplicateAction = false;
    saveAndContinueEditingAction = true;
    saveAndNewAction = true;
    setupHandlerType = 'record/edit';
    async actionSave(data) {
      data = data || {};
      const isNew = this.isNew;
      try {
        await this.save(data.options);
      } catch (reason) {
        return await Promise.reject(reason);
      }
      if (this.options.duplicateSourceId) {
        this.returnUrl = null;
      }
      this.exit(isNew ? 'create' : 'save');
    }

    /**
     * A `cancel` action.
     */
    actionCancel() {
      this.cancel();
    }

    /**
     * Cancel.
     */
    cancel() {
      if (this.isChanged) {
        this.resetModelChanges();
      }
      this.setIsNotChanged();
      this.exit('cancel');
    }
    setupBeforeFinal() {
      let promise = undefined;
      if (this.model.isNew()) {
        promise = this.populateDefaults();
      }
      if (!promise) {
        // Attributes are yet not ready.
        super.setupBeforeFinal();
      }

      // @todo To be removed.
      if (promise) {
        this.wait(promise);
        promise.then(() => {
          super.setupBeforeFinal();
          this.processDynamicLogic();
        });
      }
      if (this.model.isNew()) {
        this.once('after:render', () => {
          this.model.setMultiple(this.fetch(), {
            silent: true
          });
        });
      }
      if (this.options.focusForCreate) {
        this.once('after:render', () => {
          if (this.$el.closest('.modal').length) {
            setTimeout(() => this.focusForCreate(), 50);
            return;
          }
          this.focusForCreate();
        });
      }
      this.setupHighlight();
    }
    setupActionItems() {
      super.setupActionItems();
      if (this.saveAndContinueEditingAction && this.entityType && this.getAcl().checkScope(this.entityType, 'edit')) {
        this.dropdownItemList.push({
          name: 'saveAndContinueEditing',
          label: 'Save & Continue Editing',
          title: 'Ctrl+S',
          groupIndex: 0,
          iconClass: 'far fa-floppy-disk'
        });
      }
      if (this.isNew && this.saveAndNewAction && this.entityType && this.getAcl().checkScope(this.entityType, 'create')) {
        this.dropdownItemList.push({
          name: 'saveAndNew',
          label: 'Save & New',
          title: 'Ctrl+Alt+Enter',
          groupIndex: 0
        });
      }
    }

    /**
     * A `save-and-create-new` action.
     */
    actionSaveAndNew(data) {
      data = data || {};
      const proceedCallback = () => {
        _ui.default.success(this.translate('Created'));
        this.getRouter().dispatch(this.scope, 'create', {
          rootUrl: this.options.rootUrl,
          focusForCreate: !!data.focusForCreate
        });
        this.getRouter().navigate(`#${this.scope}/create`, {
          trigger: false
        });
      };
      this.save(data.options).then(proceedCallback).catch(() => {});
      if (this.lastSaveCancelReason === 'notModified') {
        proceedCallback();
      }
    }
    handleShortcutKeyEscape(event) {
      if (this.buttonsDisabled) {
        return;
      }
      if (this.buttonList.findIndex(item => item.name === 'cancel' && !item.hidden && !item.disabled) === -1) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const focusedFieldView = this.getFocusedFieldView();
      if (focusedFieldView) {
        this.model.setMultiple(focusedFieldView.fetch());
      }
      if (this.isChanged) {
        this.confirm({
          message: this.translate('confirmLeaveOutMessage', 'messages')
        }).then(() => this.actionCancel());
        return;
      }
      this.actionCancel();
    }
    handleShortcutKeyCtrlAltEnter(event) {
      if (this.buttonsDisabled) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!this.saveAndNewAction) {
        return;
      }
      if (!this.hasAvailableActionItem('saveAndNew')) {
        return;
      }
      this.actionSaveAndNew({
        focusForCreate: true
      });
    }
    setupHighlight() {
      if (!this.options.highlightFieldList) {
        return;
      }
      this.on('after:render', () => {
        const fieldList = this.options.highlightFieldList;
        fieldList.map(it => this.getFieldView(it)).filter(view => view != null).forEach(view => view.highlight());
      });
    }
  }
  var _default = _exports.default = EditRecordView;
});
//# sourceMappingURL=edit.js.map ;