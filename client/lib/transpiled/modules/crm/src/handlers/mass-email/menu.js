define("modules/crm/handlers/mass-email/menu", ["exports", "action-handler", "views/record/detail", "ui"], function (_exports, _actionHandler, _detail, _ui) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _actionHandler = _interopRequireDefault(_actionHandler);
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

  // noinspection JSUnusedGlobalSymbols
  class MassEmailMenuHandler extends _actionHandler.default {
    // noinspection JSUnusedGlobalSymbols
    async pause() {
      await this.setStatus('Paused');
      if (this.getView().model.attributes.status !== 'Paused') {
        _ui.default.notify();
        return;
      }
      this.showSuccess('Paused');
    }

    // noinspection JSUnusedGlobalSymbols
    async resume() {
      await this.setStatus('In Process');
      this.showSuccess('Resumed');
    }

    // noinspection JSUnusedGlobalSymbols
    pauseAvailable() {
      return this.isAvailable('In Process');
    }

    // noinspection JSUnusedGlobalSymbols
    resumeAvailable() {
      return this.isAvailable('Paused');
    }
    async setStatus(status) {
      const model = this.getView().model;
      _ui.default.notifyWait();
      await model.save({
        status: status
      }, {
        patch: true
      });
    }
    showSuccess(label) {
      _ui.default.success(this.view.translate(label, 'labels', 'MassEmail'));
    }
    isAvailable(status) {
      const recordView = this.view.getView('record');
      if (recordView instanceof _detail.default && recordView.isEditMode()) {
        return false;
      }
      return this.getView().model.attributes.status === status;
    }
    getView() {
      return this.view;
    }
  }
  _exports.default = MassEmailMenuHandler;
});
//# sourceMappingURL=menu.js.map ;