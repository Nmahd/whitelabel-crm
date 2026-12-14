define("handlers/o-auth-access-token/revoke-mass-action", ["exports", "action-handler", "helpers/mass-action", "ui", "ajax"], function (_exports, _actionHandler, _massAction, _ui, _ajax) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _actionHandler = _interopRequireDefault(_actionHandler);
  _massAction = _interopRequireDefault(_massAction);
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

  /**
   * Important. Used for AccessToken, RefreshToken, AuthorizationCode.
   */
  // noinspection JSUnusedGlobalSymbols
  class RevokeMassActionHandler extends _actionHandler.default {
    async process() {
      const view = this.view;
      const helper = new _massAction.default(this.view);
      const params = view.getMassActionSelectionPostData();
      const idle = !!params.searchParams && helper.checkIsIdle(view.collection.total);
      const onDone = count => {
        const msg = this.view.translate('massRevokeDone', 'messages', 'OAuthAccessToken').replace('{count}', count.toString());
        _ui.default.success(msg);
      };
      _ui.default.notifyWait();
      const result = await _ajax.default.postRequest('MassAction', {
        entityType: view.collection.entityType,
        action: 'revoke',
        params: params,
        idle: idle
      });
      if (result.id) {
        const view = await helper.process(result.id, 'revoke');
        this.view.listenToOnce(view, 'close:success', result => onDone(result.count));
        return;
      }
      onDone(result.count);
    }
  }
  _exports.default = RevokeMassActionHandler;
});
//# sourceMappingURL=revoke-mass-action.js.map ;