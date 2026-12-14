define("views/admin/link-manager/modals/edit-params", ["exports", "views/modal", "model", "views/record/edit-for-modal", "views/fields/bool", "ui", "ajax"], function (_exports, _modal, _model, _editForModal, _bool, _ui, _ajax) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _modal = _interopRequireDefault(_modal);
  _model = _interopRequireDefault(_model);
  _editForModal = _interopRequireDefault(_editForModal);
  _bool = _interopRequireDefault(_bool);
  _ui = _interopRequireDefault(_ui);
  _ajax = _interopRequireDefault(_ajax);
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

  class LinkManagerEditParamsModalView extends _modal.default {
    templateContent = `
        <div class="record no-side-margin">{{{record}}}</div>
    `;

    /**
     * @private
     * @type {string}
     */
    type;

    /**
     * @private
     * @type {string|null}
     */
    foreignType = null;

    /**
     * @private
     * @type {string|null}
     */
    foreignEntityType;

    /**
     * @param {{
     *     entityType: string,
     *     link: string,
     * }} props
     */
    constructor(props) {
      super();
      this.props = props;
    }
    setup() {
      this.headerText = this.translate('Parameters', 'labels', 'EntityManager') + ' · ' + this.translate(this.props.entityType, 'scopeNames') + ' · ' + this.translate(this.props.link, 'links', this.props.entityType);
      this.systemEntityTypeList = ['User', 'Team'];

      /** @type {{type: string, isCustom?: boolean, entity?: string, foreign?: string|null}} */
      const defs = this.getMetadata().get(`entityDefs.${this.props.entityType}.links.${this.props.link}`) || {};
      this.type = defs.type;
      const foreignEntityType = defs.entity ?? null;
      const foreign = defs.foreign;
      this.foreignEntityType = foreignEntityType;
      if (foreignEntityType && foreign) {
        this.foreignType = this.getMetadata().get(`entityDefs.${foreignEntityType}.links.${foreign}.type`);
      }
      this.buttonList = [{
        name: 'save',
        style: 'danger',
        label: 'Save',
        onClick: () => this.save()
      }, {
        name: 'cancel',
        label: 'Cancel',
        onClick: () => this.close()
      }];
      this.shortcutKeys = {
        'Control+Enter': e => {
          e.preventDefault();
          e.stopPropagation();
          this.save();
        },
        'Control+KeyS': e => {
          e.preventDefault();
          e.stopPropagation();
          this.save(true);
        }
      };
      if (!defs.isCustom) {
        this.addDropdownItem({
          name: 'resetToDefault',
          text: this.translate('Reset to Default', 'labels', 'Admin'),
          onClick: () => this.resetToDefault()
        });
      }
      this.formModel = new _model.default(this.getParamsFromMetadata());
      this.recordView = new _editForModal.default({
        model: this.formModel,
        detailLayout: [{
          rows: [[{
            view: new _bool.default({
              name: 'readOnly',
              labelText: this.translate('readOnly', 'fields', 'Admin'),
              params: {
                tooltip: 'EntityManager.linkParamReadOnly'
              }
            })
          }, false], [{
            view: new _bool.default({
              name: 'cascadeRemoval',
              labelText: this.translate('cascadeRemoval', 'fields', 'Admin'),
              params: {
                tooltip: 'EntityManager.linkParamCascadeRemoval'
              }
            })
          }, false]]
        }]
      });
      this.assignView('record', this.recordView).then(() => {
        if (!this.hasReadOnly()) {
          this.recordView.hideField('readOnly');
          this.recordView.setFieldReadOnly('readOnly');
        }
        if (!this.hasCascadeRemoval()) {
          this.recordView.hideField('cascadeRemoval');
          this.recordView.setFieldReadOnly('cascadeRemoval');
        }
      });
    }

    /**
     * @private
     * @return {boolean}
     */
    hasReadOnly() {
      return ['hasMany', 'hasChildren'].includes(this.type);
    }

    /**
     * @private
     * @return {boolean}
     */
    hasCascadeRemoval() {
      if (!this.foreignEntityType) {
        return false;
      }
      if (!this.getMetadata().get(`scopes.${this.foreignEntityType}.object`) || this.systemEntityTypeList.includes(this.foreignEntityType)) {
        return false;
      }
      return ['hasChildren', 'hasOne'].includes(this.type) || this.type === 'belongsTo' && this.foreignType === 'hasOne' || this.type === 'hasMany' && this.foreignType === 'belongsTo';
    }

    /**
     * @private
     * @return {Record}
     */
    getParamsFromMetadata() {
      /** @type {Record} */
      const defs = this.getMetadata().get(`entityDefs.${this.props.entityType}.links.${this.props.link}`) || {};
      return {
        readOnly: defs.readOnly ?? false,
        cascadeRemoval: defs.cascadeRemoval ?? false
      };
    }

    /**
     * @private
     */
    disableAllActionItems() {
      this.disableButton('save');
      this.hideActionItem('resetToDefault');
    }

    /**
     * @private
     */
    enableAllActionItems() {
      this.enableButton('save');
      this.showActionItem('resetToDefault');
    }

    /**
     * @private
     */
    async save(noClose = false) {
      if (this.recordView.validate()) {
        return;
      }
      this.disableAllActionItems();
      _ui.default.notifyWait();
      const params = {};
      if (this.hasReadOnly()) {
        params.readOnly = this.formModel.attributes.readOnly;
      }
      if (this.hasCascadeRemoval()) {
        params.cascadeRemoval = this.formModel.attributes.cascadeRemoval;
      }
      try {
        await Espo.Ajax.postRequest('EntityManager/action/updateLinkParams', {
          entityType: this.props.entityType,
          link: this.props.link,
          params: params
        });
      } catch (e) {
        this.enableAllActionItems();
        return;
      }
      await Promise.all([this.getMetadata().loadSkipCache()]);
      this.broadcastUpdate();
      if (!noClose) {
        this.close();
      } else {
        this.enableAllActionItems();
      }
      _ui.default.success(this.translate('Saved'));
    }

    /**
     * @private
     */
    async resetToDefault() {
      this.disableAllActionItems();
      _ui.default.notifyWait();
      try {
        await _ajax.default.postRequest('EntityManager/action/resetLinkParamsToDefault', {
          entityType: this.props.entityType,
          link: this.props.link
        });
      } catch (e) {
        this.enableAllActionItems();
        return;
      }
      await Promise.all([this.getMetadata().loadSkipCache()]);
      this.broadcastUpdate();
      this.formModel.setMultiple(this.getParamsFromMetadata());
      this.enableAllActionItems();
      _ui.default.success(this.translate('Saved'));
    }

    /**
     * @private
     */
    broadcastUpdate() {
      this.getHelper().broadcastChannel.postMessage('update:metadata');
    }
  }
  _exports.default = LinkManagerEditParamsModalView;
});
//# sourceMappingURL=edit-params.js.map ;