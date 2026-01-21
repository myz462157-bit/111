/**
 * Map Controller for SillyTavern Real World Map Extension
 * This script is now a module responsible for all panel-related logic.
 */

// DOM Element IDs
const PANEL_ID = '#rwm-panel';
const TOGGLE_BTN_ID = '#rwm-toggle-btn';
const SETUP_VIEW_ID = '#setup-view';
const MAP_VIEW_ID = '#map-view';
const SAVE_API_KEY_BTN_ID = '#save-api-key-btn';
const ERROR_MESSAGE_ID = '#error-message';
const MAP_SEARCH_INPUT_ID = '#map-search-input';
const NEARBY_SEARCH_INPUT_ID = '#nearby-search-input';
const NEARBY_SEARCH_BTN_ID = '#nearby-search-btn';
const SEARCH_RESULTS_PANEL_ID = '#search-results-panel';


// Provider-specific DOM IDs
const GOOGLE_GROUP_ID = '#google-key-group';
const GAODE_GROUP_ID = '#gaode-key-group';
const GOOGLE_API_KEY_INPUT_ID = '#google-api-key-input';
const GAODE_API_KEY_INPUT_ID = '#gaode-api-key-input';
const GAODE_SECRET_KEY_INPUT_ID = '#gaode-secret-key-input';

// Local Storage Keys
const PROVIDER_KEY = 'mapProvider_RWM';
const GOOGLE_API_KEY = 'googleMapsApiKey_RWM';
const GAODE_API_KEY = 'gaodeMapsApiKey_RWM';
const GAODE_SECRET_KEY = 'gaodeMapsSecretKey_RWM';


export class MapController {
  
  constructor(dependencies) {
    this.parentWindow = dependencies.parentWindow;
    this.$ = dependencies.jQuery;
    this.context = dependencies.context;

    this.isPanelVisible = false;
    this.selectedProvider = 'google'; // Default selection
    
    // Map objects
    this.map = null;
    this.mainMarker = null;
    this.poiMarkers = [];
    this.currentSearchCenter = null;
    this.infoWindow = null; 

    // Service objects
    this.autoComplete = null;
    this.placeSearch = null;
    this.geocoder = null;

    this.panel = this.$(this.parentWindow.document.body).find(PANEL_ID);
    this.toggleBtn = this.$(this.parentWindow.document.body).find(TOGGLE_BTN_ID);

    if (this.panel.length === 0) {
      console.error('%c[真实世界地图] 错误：UI面板元素未找到。控制器无法初始化。', 'color: #d93025; font-weight: bold;');
      return;
    }
    
    console.log('%c[真实世界地图] MapController正在初始化DOM元素...', 'color: #1a73e8;');
    this.setupView = this.panel.find(SETUP_VIEW_ID);
    this.mapView = this.panel.find(MAP_VIEW_ID);
    this.saveApiKeyBtn = this.panel.find(SAVE_API_KEY_BTN_ID);
    this.errorMessage = this.panel.find(ERROR_MESSAGE_ID);
    this.mapSearchInput = this.panel.find(MAP_SEARCH_INPUT_ID);
    this.nearbySearchInput = this.panel.find(NEARBY_SEARCH_INPUT_ID);
    this.nearbySearchBtn = this.panel.find(NEARBY_SEARCH_BTN_ID);
    this.searchResultsPanel = this.panel.find(SEARCH_RESULTS_PANEL_ID);

    this.providerBtns = this.panel.find('.provider-btn');
    this.googleGroup = this.panel.find(GOOGLE_GROUP_ID);
    this.gaodeGroup = this.panel.find(GAODE_GROUP_ID);
    this.googleApiKeyInput = this.panel.find(GOOGLE_API_KEY_INPUT_ID);
    this.gaodeApiKeyInput = this.panel.find(GAODE_API_KEY_INPUT_ID);
    this.gaodeSecretKeyInput = this.panel.find(GAODE_SECRET_KEY_INPUT_ID);

    this.init();
  }

  init() {
    console.log('%c[真实世界地图] 开始执行init流程...', 'color: #1a73e8;');
    this.provider = this.parentWindow.localStorage.getItem(PROVIDER_KEY);
    
    let keysAreSet = false;
    if (this.provider === 'google') {
        this.apiKey = this.parentWindow.localStorage.getItem(GOOGLE_API_KEY);
        keysAreSet = !!this.apiKey;
    } else if (this.provider === 'gaode') {
        this.apiKey = this.parentWindow.localStorage.getItem(GAODE_API_KEY);
        this.secretKey = this.parentWindow.localStorage.getItem(GAODE_SECRET_KEY);
        keysAreSet = !!this.apiKey && !!this.secretKey;
    }

    if (this.provider && keysAreSet) {
      this.showMapView();
      this.loadMapSDK();
    } else {
      this.showSetupView();
    }

    // Event Listeners
    this.saveApiKeyBtn.on('click', () => this.handleSaveKeys());
    this.toggleBtn.on('click', () => this.togglePanel());
    this.providerBtns.on('click', (e) => this.selectProvider(this.$(e.currentTarget).data('provider')));
    this.nearbySearchBtn.on('click', () => this.executeNearbySearch());
    this.makeDraggable();

    this.panel.hide();
    console.log('%c[真实世界地图] init流程完成，面板默认隐藏。', 'color: #1a73e8;');
  }

  togglePanel() {
    this.isPanelVisible = !this.isPanelVisible;
    this.panel.toggle(this.isPanelVisible);
  }

  showSetupView() {
    this.setupView.addClass('active').show();
    this.mapView.removeClass('active').hide();
    this.selectProvider(this.provider || 'google');
  }

  showMapView() {
    this.setupView.removeClass('active').hide();
    this.mapView.addClass('active').show();
  }

  selectProvider(provider) {
      this.selectedProvider = provider;
      this.providerBtns.removeClass('active').filter(`[data-provider="${provider}"]`).addClass('active');
      this.googleGroup.toggle(provider === 'google');
      this.gaodeGroup.toggle(provider === 'gaode');
      this.errorMessage.text('');
  }

  handleSaveKeys() {
    this.parentWindow.localStorage.setItem(PROVIDER_KEY, this.selectedProvider);
    let isValid = false;
    if (this.selectedProvider === 'google') {
        const key = this.googleApiKeyInput.val()?.trim();
        if (key) {
            this.parentWindow.localStorage.setItem(GOOGLE_API_KEY, key);
            isValid = true;
        } else {
            this.errorMessage.text('Google Maps API 密钥不能为空。');
        }
    } else if (this.selectedProvider === 'gaode') {
        const key = this.gaodeApiKeyInput.val()?.trim();
        const secret = this.gaodeSecretKeyInput.val()?.trim();
        if (key && secret) {
            this.parentWindow.localStorage.setItem(GAODE_API_KEY, key);
            this.parentWindow.localStorage.setItem(GAODE_SECRET_KEY, secret);
            isValid = true;
        } else {
            this.errorMessage.text('高德地图的 API Key 和安全密钥均不能为空。');
        }
    }
    if (isValid) this.parentWindow.location.reload();
  }

  handleMapLoadError(provider, message) {
    console.error(`%c[真实世界地图] ${provider}地图加载失败: ${message}`, 'color: #d93025; font-weight: bold;');
    this.parentWindow.localStorage.removeItem(PROVIDER_KEY);
    this.parentWindow.localStorage.removeItem(GOOGLE_API_KEY);
    this.parentWindow.localStorage.removeItem(GAODE_API_KEY);
    this.parentWindow.localStorage.removeItem(GAODE_SECRET_KEY);
    this.showSetupView();
    this.errorMessage.text(message);
  }

  loadMapSDK() {
    if ((this.provider === 'google' && !this.apiKey) || (this.provider === 'gaode' && (!this.apiKey || !this.secretKey))) {
        this.handleMapLoadError(this.provider, '无法加载地图：API密钥丢失。');
        return;
    }

    if (this.provider === 'google' && this.parentWindow.google?.maps) {
        this.initializeMap();
        return;
    }
    if (this.provider === 'gaode' && this.parentWindow.AMap) {
        this.initializeMap();
        return;
    }
    
    const script = this.parentWindow.document.createElement('script');
    script.async = true;
    script.defer = true;
    
    if (this.provider === 'google') {
        this.parentWindow.gm_authFailure = () => this.handleMapLoadError('Google', 'Google Maps API密钥无效或已过期。');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${this.apiKey}&libraries=places,marker,geocoding&callback=Function.prototype`;
        script.onload = () => this.initializeMap();
        script.onerror = () => this.handleMapLoadError('Google', '加载Google Maps SDK失败。');
    } else if (this.provider === 'gaode') {
        this.parentWindow._AMapSecurityConfig = { securityJsCode: this.secretKey };
        script.src = `https://webapi.amap.com/maps?v=2.0&key=${this.apiKey}&plugin=AMap.Geocoder,AMap.AutoComplete,AMap.PlaceSearch`;
        script.onload = () => this.initializeMap();
        script.onerror = () => this.handleMapLoadError('Gaode', '加载高德地图SDK失败，请检查密钥。');
    }

    this.parentWindow.document.head.appendChild(script);
  }

  initializeMap() {
    const mapElement = this.panel.find('#mapContainer')[0];
    const mapSearchInput = this.mapSearchInput[0];

    try {
        if (this.provider === 'google') {
            const maps = this.parentWindow.google.maps;
            this.map = new maps.Map(mapElement, { center: { lat: 31.2304, lng: 121.4737 }, zoom: 12, mapId: 'DEMO_MAP_ID' });
            this.map.addListener('click', (e) => this.handleMapClick(e));
            this.initializeGoogleServices(mapSearchInput);
        } else if (this.provider === 'gaode') {
            this.map = new this.parentWindow.AMap.Map(mapElement, { center: [121.4737, 31.2304], zoom: 12 });
            this.map.on('click', (e) => this.handleMapClick(e));
            this.initializeGaodeServices(mapSearchInput);
        }
    } catch (error) {
        this.handleMapLoadError(this.provider, `初始化地图库时出错: ${error.message}`);
    }
  }

  initializeGoogleServices(inputElement) {
    const places = this.parentWindow.google.maps.places;
    const maps = this.parentWindow.google.maps;
    
    this.geocoder = new maps.Geocoder();
    this.placeSearch = new places.PlacesService(this.map);
    this.autoComplete = new places.Autocomplete(inputElement);
    this.autoComplete.setFields(['place_id', 'name', 'geometry', 'formatted_address']);

    this.autoComplete.addListener('place_changed', () => {
        const place = this.autoComplete.getPlace();
        if (!place.geometry || !place.geometry.location) {
            this.showToast(`未找到“${place.name}”的详细信息。`, 'warning');
            return;
        }

        this.clearPoiMarkers();
        this.searchResultsPanel.empty().hide();

        if (place.geometry.viewport) this.map.fitBounds(place.geometry.viewport);
        else {
            this.map.setCenter(place.geometry.location);
            this.map.setZoom(17);
        }
        this.updateMainMarker(place.geometry.location);
        this.showInteractionPopup({ name: place.name, address: place.formatted_address || place.name }, place.geometry.location);
    });
  }

  initializeGaodeServices(inputElement) {
    const AMap = this.parentWindow.AMap;
    this.autoComplete = new AMap.AutoComplete({ input: inputElement });
    this.placeSearch = new AMap.PlaceSearch({ map: this.map });
    
    this.autoComplete.on('select', (e) => {
        const poi = e.poi;
        if (poi && poi.location) {
            this.clearPoiMarkers();
            this.searchResultsPanel.empty().hide();
            this.map.setCenter(poi.location);
            this.map.setZoom(15);
            this.updateMainMarker(poi.location);
            this.showInteractionPopup(poi, poi.location);
            this.mapSearchInput.val(poi.name);
        }
    });
  }

  handleMapClick(event) {
    const position = this.provider === 'gaode' ? event.lnglat : event.latLng;
    if (this.infoWindow) this.infoWindow.close();
    this.clearPoiMarkers();
    this.searchResultsPanel.empty().hide();
    this.updateMainMarker(position);
    this.showInteractionPopupForPosition(position);
  }
  
  clearPoiMarkers() {
    this.poiMarkers.forEach(marker => marker.setMap(null));
    this.poiMarkers = [];
  }
  
  updateMainMarker(position) {
    this.currentSearchCenter = position;
    if (this.mainMarker) {
        this.mainMarker.setMap(null);
    }
    
    if (this.provider === 'google') {
        this.mainMarker = new this.parentWindow.google.maps.Marker({ position, map: this.map });
    } else if (this.provider === 'gaode') {
        this.mainMarker = new this.parentWindow.AMap.Marker({ position, map: this.map });
    }
  }

  showInteractionPopupForPosition(position) {
    if (this.provider === 'google') {
        this.geocoder.geocode({ location: position }, (results, status) => {
            if (status === 'OK' && results[0]) {
                const poi = {
                    name: results[0].formatted_address.split(',')[0],
                    address: results[0].formatted_address
                };
                this.showInteractionPopup(poi, position);
            } else {
                this.showToast('无法在此处找到地点信息。', 'warning');
            }
        });
    } else if (this.provider === 'gaode') {
        const geocoder = new this.parentWindow.AMap.Geocoder();
        geocoder.getAddress(position, (status, result) => {
            if (status === 'complete' && result.regeocode) {
                const poi = {
                    name: result.regeocode.addressComponent.street + result.regeocode.addressComponent.streetNumber,
                    address: result.regeocode.formattedAddress
                };
                this.showInteractionPopup(poi, position);
            } else {
                this.showToast('无法在此处找到地点信息。', 'warning');
            }
        });
    }
  }
  
  executeNearbySearch() {
    const keyword = this.nearbySearchInput.val()?.trim();
    if (!keyword) {
      this.showToast('请输入周边搜索关键词。', 'warning');
      return;
    }
    if (!this.currentSearchCenter) {
      this.showToast('请先在地图上选择一个中心点。', 'warning');
      return;
    }
    
    this.clearPoiMarkers();
    if (this.provider === 'google') {
        this.placeSearch.nearbySearch({
            location: this.currentSearchCenter,
            radius: 2000,
            keyword: keyword,
        }, (results, status) => {
            if (status === this.parentWindow.google.maps.places.PlacesServiceStatus.OK && results) {
                this.displaySearchResults(results);
            } else {
                this.showToast(`未找到附近的“${keyword}”。`, 'info');
                this.searchResultsPanel.hide();
            }
        });
    } else if (this.provider === 'gaode') {
        this.placeSearch.searchNearBy(keyword, this.currentSearchCenter, 2000, (status, result) => {
            if (status === 'complete' && result.poiList && result.poiList.pois.length > 0) {
                this.displaySearchResults(result.poiList.pois);
            } else {
                this.showToast(`未找到附近的“${keyword}”。`, 'info');
                this.searchResultsPanel.hide();
            }
        });
    }
  }

  displaySearchResults(pois) {
    this.clearPoiMarkers();
    this.searchResultsPanel.empty().show();

    pois.forEach(poi => {
        const position = this.provider === 'google' ? poi.geometry.location : poi.location;
        const name = poi.name; // Simplified, both providers have .name
        const address = this.provider === 'google' ? poi.vicinity : poi.address;
        
        let marker;
        if (this.provider === 'google') {
             marker = new this.parentWindow.google.maps.Marker({ position, map: this.map, title: name });
             marker.addListener('click', () => {
                this.updateMainMarker(position);
                this.showInteractionPopup({ name, address }, position);
            });
        } else {
            marker = new this.parentWindow.AMap.Marker({ position, map: this.map, title: name });
            marker.on('click', () => {
                this.updateMainMarker(position);
                this.showInteractionPopup({ name, address }, position);
            });
        }
        this.poiMarkers.push(marker);

        const item = this.$('<div></div>').addClass('result-item');
        item.html(`<div class="result-item-name">${name}</div><div class="result-item-address">${address || ''}</div>`);
        item.on('click', () => {
            this.map.setCenter(position);
            this.map.setZoom(16);
            this.updateMainMarker(position);
            this.showInteractionPopup({ name, address }, position);
        });
        this.searchResultsPanel.append(item);
    });
  }
  
  showInteractionPopup(poi, position) {
    if (!poi || (!poi.name && !poi.address)) {
        this.showToast('无法获取地点信息。', 'warning');
        return;
    }
    
    const locationName = poi.address || poi.name;
    if (!locationName) return;

    if (this.infoWindow) {
        this.infoWindow.close();
    }

    const contentHtml =
        '<div class="rwm-infowindow">' +
            '<h4>' + locationName + '</h4>' +
            '<div class="rwm-infowindow-buttons">' +
                '<button class="rwm-infowindow-btn rwm-goto-btn">前往</button>' +
                '<button class="rwm-infowindow-btn rwm-query-btn">查询</button>' +
            '</div>' +
        '</div>';
    const content = this.$(contentHtml);
    
    content.find('.rwm-goto-btn').on('click', () => {
        const command = `/setinput {{user}}前往了${locationName}`;
        this.executeSillyTavernCommand(command);
        if (this.infoWindow) this.infoWindow.close();
    });

    content.find('.rwm-query-btn').on('click', () => {
        const command = `/setinput {{user}}搜索了${locationName}`;
        this.executeSillyTavernCommand(command);
        if (this.infoWindow) this.infoWindow.close();
    });

    if (this.provider === 'google') {
        if (!this.mainMarker) { console.error("mainMarker is not available for InfoWindow"); return; }
        const InfoWindow = this.parentWindow.google.maps.InfoWindow;
        this.infoWindow = new InfoWindow({ content: content[0] });
        this.infoWindow.open({
            map: this.map,
            anchor: this.mainMarker,
            shouldFocus: false,
        });
    } else if (this.provider === 'gaode') {
        const AMap = this.parentWindow.AMap;
        this.infoWindow = new AMap.InfoWindow({
            content: content[0],
            offset: new AMap.Pixel(0, -30)
        });
        this.infoWindow.open(this.map, position);
    }
  }

  executeSillyTavernCommand(command) {
    if (this.context && typeof this.context.executeSlashCommandsWithOptions === 'function') {
        this.context.executeSlashCommandsWithOptions(command);
        this.showToast('指令已发送到输入框。', 'success');
        console.log(`%c[真实世界地图] 执行指令: ${command}`, 'color: #4CAF50;');
    } else {
        const errorMessage = 'SillyTavern 上下文或 executeSlashCommandsWithOptions 函数未找到。';
        console.error(`%c[真实世界地图] ${errorMessage}`, 'color: #d93025; font-weight: bold;');
        this.showToast(errorMessage, 'error');
    }
  }

  showToast(message, type = 'info') {
    if (this.parentWindow.toastr) {
      this.parentWindow.toastr[type](message);
    } else {
      console.log(`[Toast-${type}] ${message}`);
    }
  }

  makeDraggable() {
    this.panel.draggable({
      handle: ".rwm-status-bar",
      containment: "parent",
      distance: 15,
    });
  }
}
