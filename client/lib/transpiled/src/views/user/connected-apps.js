define("views/user/connected-apps", ["exports", "view", "ajax", "ui"], function (_exports, _view, _ajax, _ui) {
  "use strict";

  Object.defineProperty(_exports, "__esModule", {
    value: true
  });
  _exports.default = void 0;
  _view = _interopRequireDefault(_view);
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

  class UserConnectedAppsView extends _view.default {
    // language=Handlebars
    templateContent = `
        <div class="header page-header">
            <h3>
                <a href="#User">{{translate 'User' category='scopeNamesPlural'}}</a>
                <span class="breadcrumb-separator"><span></span></span>
                <a href="#User/view/{{user.id}}">{{user.name}}</a>
                <span class="breadcrumb-separator"><span></span></span>
                <span>{{translate 'Connected Apps' scope='User'}}</span>
            </h3>
        </div>
        <div>{{{record}}}</div>
    `;
    data() {
      return {
        user: this.recordData.user
      };
    }
    setup() {
      this.wait((async () => {
        await this.fetchData();
        const state = {
          list: this.recordData.list
        };
        const recordView = new RecordView({
          state: state,
          user: {
            id: this.options.id
          },
          onUpdate: async () => {
            await this.fetchData();
            state.list = this.recordData.list;
            await recordView.reRender();
            _ui.default.success(this.translate('Done'));
          }
        });
        await this.assignView('record', recordView);
      })());
    }
    async fetchData() {
      _ui.default.notifyWait();
      this.recordData = await _ajax.default.getRequest(`User/${this.options.id}/connectedApps`);
      _ui.default.notify();
    }
  }
  _exports.default = UserConnectedAppsView;
  class RecordView extends _view.default {
    // language=Handlebars
    templateContent = `
        {{#if list.length}}
            <ul class="list-group list-group-panel" style="max-width: var(--600px)">
                {{#each list}}
                    <li class="list-group-item">
                        <div style="display: flex;">
                            <div class="detail-field-container">{{name}}</div>
                            <div style="margin-inline-start: auto;">
                                <button
                                    class="btn btn-default"
                                    data-action="disconnect"
                                    data-id="{{id}}"
                                    {{#if ../isDisabled}}
                                        disabled="disabled"
                                    {{/if}}
                                >{{translate 'Disconnect'}}</button>
                            </div>
                        </div>
                    </li>
                {{/each}}
            </ul>
        {{else}}
            <div class="no-data">{{translate 'No Data'}}</div>
        {{/if}}
    `;
    isDisabled = false;
    data() {
      return {
        isDisabled: this.isDisabled,
        list: this.options.state.list
      };
    }
    setup() {
      this.addActionHandler('disconnect', (_, target) => {
        const id = target.dataset.id;
        this.handleDisconnect(id);
      });
    }
    async handleDisconnect(id) {
      this.isDisabled = true;
      await this.reRender();
      _ui.default.notifyWait();
      try {
        await _ajax.default.deleteRequest(`User/${this.options.user.id}/connectedApps/${id}`);
      } catch (e) {
        this.isDisabled = false;
        await this.reRender();
        return;
      }
      _ui.default.notify();
      this.isDisabled = false;
      await this.reRender();
      this.options.onUpdate();
    }
  }
});
//# sourceMappingURL=connected-apps.js.map ;