// Основной модуль приложения
const DeviceManager = (function() {
    // Состояние приложения
    const state = {
        files: [],
        currentFile: null,
        locationWatchId: null,
        locationData: null,
        cameraStream: null,
        photos: [],
        audioRecorder: null,
        audioChunks: [],
        isRecording: false,
        recordingStartTime: null,
        recordingTimer: null
    };

    // DOM элементы
    const elements = {
        // FileReader
        fileInput: document.getElementById('fileInput'),
        selectFilesBtn: document.getElementById('selectFilesBtn'),
        dropZone: document.getElementById('dropZone'),
        fileList: document.getElementById('fileList'),
        previewContent: document.getElementById('previewContent'),
        
        // Geolocation
        getLocationBtn: document.getElementById('getLocationBtn'),
        watchLocationBtn: document.getElementById('watchLocationBtn'),
        stopWatchBtn: document.getElementById('stopWatchBtn'),
        latitude: document.getElementById('latitude'),
        longitude: document.getElementById('longitude'),
        accuracy: document.getElementById('accuracy'),
        altitude: document.getElementById('altitude'),
        openMapBtn: document.getElementById('openMapBtn'),
        staticMap: document.getElementById('staticMap'),
        
        // Media Devices
        startCameraBtn: document.getElementById('startCameraBtn'),
        stopCameraBtn: document.getElementById('stopCameraBtn'),
        takePhotoBtn: document.getElementById('takePhotoBtn'),
        recordAudioBtn: document.getElementById('recordAudioBtn'),
        cameraPreview: document.getElementById('cameraPreview'),
        videoOverlay: document.getElementById('videoOverlay'),
        resolution: document.getElementById('resolution'),
        cameraStatus: document.getElementById('cameraStatus'),
        photosGrid: document.getElementById('photosGrid'),
        startRecordingBtn: document.getElementById('startRecordingBtn'),
        stopRecordingBtn: document.getElementById('stopRecordingBtn'),
        playRecordingBtn: document.getElementById('playRecordingBtn'),
        audioVisualizer: document.getElementById('audioVisualizer'),
        recordingDuration: document.getElementById('recordingDuration'),
        recordingStatus: document.getElementById('recordingStatus'),
        
        // Статус бар
        statusMessage: document.getElementById('statusMessage'),
        fileStatus: document.querySelector('#fileStatus span'),
        locationStatus: document.querySelector('#locationStatus span'),
        cameraStatusIndicator: document.querySelector('#cameraStatusIndicator span'),
        
        // Модальные окна
        errorModal: document.getElementById('errorModal'),
        successModal: document.getElementById('successModal'),
        errorMessage: document.getElementById('errorMessage'),
        successMessage: document.getElementById('successMessage')
    };

    // Инициализация приложения
    function init() {
        setupEventListeners();
        loadFromLocalStorage();
        updateStatusBar();
        
        // Проверяем доступность API
        checkAPIAvailability();
    }

    // Настройка обработчиков событий
    function setupEventListeners() {
        // FileReader события
        elements.selectFilesBtn.addEventListener('click', () => elements.fileInput.click());
        elements.fileInput.addEventListener('change', handleFileSelect);
        elements.dropZone.addEventListener('dragover', handleDragOver);
        elements.dropZone.addEventListener('dragleave', handleDragLeave);
        elements.dropZone.addEventListener('drop', handleFileDrop);
        elements.dropZone.addEventListener('click', () => elements.fileInput.click());
        
        // Geolocation события
        elements.getLocationBtn.addEventListener('click', getCurrentLocation);
        elements.watchLocationBtn.addEventListener('click', watchLocation);
        elements.stopWatchBtn.addEventListener('click', stopWatchingLocation);
        
        // Media Devices события
        elements.startCameraBtn.addEventListener('click', startCamera);
        elements.stopCameraBtn.addEventListener('click', stopCamera);
        elements.takePhotoBtn.addEventListener('click', takePhoto);
        elements.recordAudioBtn.addEventListener('click', requestAudioAccess);
        elements.startRecordingBtn.addEventListener('click', startRecording);
        elements.stopRecordingBtn.addEventListener('click', stopRecording);
        elements.playRecordingBtn.addEventListener('click', playRecording);
        
        // Модальные окна
        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', () => {
                elements.errorModal.classList.remove('active');
                elements.successModal.classList.remove('active');
            });
        });
        
        document.getElementById('confirmError').addEventListener('click', () => {
            elements.errorModal.classList.remove('active');
        });
        
        document.getElementById('confirmSuccess').addEventListener('click', () => {
            elements.successModal.classList.remove('active');
        });
        
        // Закрытие модальных окон по клику вне окна
        window.addEventListener('click', (e) => {
            if (e.target === elements.errorModal) {
                elements.errorModal.classList.remove('active');
            }
            if (e.target === elements.successModal) {
                elements.successModal.classList.remove('active');
            }
        });
    }

    // Проверка доступности API
    function checkAPIAvailability() {
        const checks = {
            'FileReader API': typeof FileReader !== 'undefined',
            'Drag & Drop API': 'ondragstart' in document.createElement('div'),
            'Geolocation API': 'geolocation' in navigator,
            'Media Devices API': 'mediaDevices' in navigator && 'getUserMedia' in navigator.mediaDevices
        };
        
        console.log('Доступность API:', checks);
    }

    // ==================== FileReader API ====================
    function handleFileSelect(event) {
        const files = Array.from(event.target.files);
        processFiles(files);
    }

    function handleDragOver(event) {
        event.preventDefault();
        event.stopPropagation();
        elements.dropZone.classList.add('drag-over');
    }

    function handleDragLeave(event) {
        event.preventDefault();
        event.stopPropagation();
        elements.dropZone.classList.remove('drag-over');
    }

    function handleFileDrop(event) {
        event.preventDefault();
        event.stopPropagation();
        elements.dropZone.classList.remove('drag-over');
        
        const files = Array.from(event.dataTransfer.files);
        processFiles(files);
    }

    function processFiles(files) {
        if (files.length === 0) return;
        
        files.forEach(file => {
            // Проверка размера файла (макс 10MB)
            if (file.size > 10 * 1024 * 1024) {
                showError(`Файл ${file.name} слишком большой (максимум 10MB)`);
                return;
            }
            
            // Добавляем файл в состояние
            const fileData = {
                id: Date.now() + Math.random(),
                file: file,
                name: file.name,
                size: formatFileSize(file.size),
                type: file.type,
                lastModified: new Date(file.lastModified).toLocaleString()
            };
            
            state.files.push(fileData);
            
            // Читаем и предпросматриваем файл
            readAndPreviewFile(fileData);
        });
        
        updateFileList();
        updateStatusBar();
        showSuccess(`Добавлено ${files.length} файл(ов)`);
    }

    function readAndPreviewFile(fileData) {
        const reader = new FileReader();
        
        reader.onload = function(e) {
            fileData.content = e.target.result;
            
            // Если это первый файл, показываем его предпросмотр
            if (!state.currentFile) {
                state.currentFile = fileData;
                showFilePreview(fileData);
            }
        };
        
        reader.onerror = function() {
            showError(`Ошибка при чтении файла ${fileData.name}`);
        };
        
        // Читаем файл в зависимости от типа
        if (fileData.type.startsWith('image/')) {
            reader.readAsDataURL(fileData.file);
        } else if (fileData.type === 'text/plain' || 
                   fileData.type === 'application/pdf' || 
                   fileData.type.startsWith('text/')) {
            reader.readAsText(fileData.file);
        } else {
            fileData.content = null;
        }
    }

    function showFilePreview(fileData) {
        elements.previewContent.innerHTML = '';
        
        if (!fileData.content) {
            elements.previewContent.innerHTML = `
                <div class="empty-preview">
                    <i class="fas fa-file"></i>
                    <p>Предпросмотр недоступен для этого типа файла</p>
                    <p>Имя файла: ${fileData.name}</p>
                    <p>Тип: ${fileData.type}</p>
                    <p>Размер: ${fileData.size}</p>
                </div>
            `;
            return;
        }
        
        if (fileData.type.startsWith('image/')) {
            const img = document.createElement('img');
            img.src = fileData.content;
            img.alt = fileData.name;
            elements.previewContent.appendChild(img);
        } else if (fileData.type === 'text/plain' || fileData.type.startsWith('text/')) {
            const pre = document.createElement('pre');
            pre.className = 'text-preview';
            pre.textContent = fileData.content.length > 10000 
                ? fileData.content.substring(0, 10000) + '... (файл слишком большой)' 
                : fileData.content;
            elements.previewContent.appendChild(pre);
        } else if (fileData.type === 'application/pdf') {
            elements.previewContent.innerHTML = `
                <div class="empty-preview">
                    <i class="fas fa-file-pdf"></i>
                    <p>PDF файл: ${fileData.name}</p>
                    <p>Размер: ${fileData.size}</p>
                    <p>Для просмотра PDF используйте отдельное приложение</p>
                </div>
            `;
        }
    }

    function updateFileList() {
        elements.fileList.innerHTML = '';
        
        state.files.forEach(fileData => {
            const fileItem = document.createElement('div');
            fileItem.className = `file-item ${state.currentFile?.id === fileData.id ? 'active' : ''}`;
            fileItem.dataset.id = fileData.id;
            
            // Определяем иконку по типу файла
            let icon = 'fa-file';
            if (fileData.type.startsWith('image/')) icon = 'fa-file-image';
            else if (fileData.type === 'application/pdf') icon = 'fa-file-pdf';
            else if (fileData.type.includes('text')) icon = 'fa-file-alt';
            else if (fileData.type.includes('word')) icon = 'fa-file-word';
            
            fileItem.innerHTML = `
                <div class="file-icon">
                    <i class="fas ${icon}"></i>
                </div>
                <div class="file-info">
                    <div class="file-name">${fileData.name}</div>
                    <div class="file-size">${fileData.size}</div>
                </div>
            `;
            
            fileItem.addEventListener('click', () => {
                state.currentFile = fileData;
                showFilePreview(fileData);
                updateFileList(); // Обновляем активный класс
            });
            
            elements.fileList.appendChild(fileItem);
        });
        
        // Обновляем статус файлов
        elements.fileStatus.textContent = state.files.length;
    }

    function formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // ==================== Geolocation API ====================
    function getCurrentLocation() {
        if (!navigator.geolocation) {
            showError('Geolocation не поддерживается вашим браузером');
            return;
        }
        
        showStatus('Определяем местоположение...');
        elements.getLocationBtn.disabled = true;
        
        navigator.geolocation.getCurrentPosition(
            // Успех
            (position) => {
                handleLocationSuccess(position);
                elements.getLocationBtn.disabled = false;
                showSuccess('Местоположение получено');
            },
            // Ошибка
            (error) => {
                handleLocationError(error);
                elements.getLocationBtn.disabled = false;
            },
            // Опции
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    }

    function watchLocation() {
        if (!navigator.geolocation) {
            showError('Geolocation не поддерживается вашим браузером');
            return;
        }
        
        if (state.locationWatchId) {
            showError('Слежение уже активно');
            return;
        }
        
        showStatus('Начинаем слежение за местоположением...');
        elements.watchLocationBtn.disabled = true;
        elements.stopWatchBtn.disabled = false;
        
        state.locationWatchId = navigator.geolocation.watchPosition(
            handleLocationSuccess,
            handleLocationError,
            {
                enableHighAccuracy: true,
                timeout: 5000,
                maximumAge: 0
            }
        );
        
        showSuccess('Слежение за местоположением начато');
    }

    function stopWatchingLocation() {
        if (state.locationWatchId) {
            navigator.geolocation.clearWatch(state.locationWatchId);
            state.locationWatchId = null;
            elements.watchLocationBtn.disabled = false;
            elements.stopWatchBtn.disabled = true;
            showSuccess('Слежение остановлено');
        }
    }

    function handleLocationSuccess(position) {
        const { latitude, longitude, accuracy, altitude } = position.coords;
        
        // Сохраняем данные
        state.locationData = {
            latitude,
            longitude,
            accuracy,
            altitude: altitude || 'Недоступно',
            timestamp: new Date(position.timestamp).toLocaleString()
        };
        
        // Обновляем UI
        elements.latitude.textContent = latitude.toFixed(6);
        elements.longitude.textContent = longitude.toFixed(6);
        elements.accuracy.textContent = Math.round(accuracy);
        elements.altitude.textContent = altitude ? Math.round(altitude) : '-';
        
        // Обновляем ссылку на карту
        const mapUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
        elements.openMapBtn.href = mapUrl;
        elements.openMapBtn.style.display = 'inline-block';
        
        // Показываем статичную карту
        showStaticMap(latitude, longitude);
        
        // Обновляем статус
        updateStatusBar();
        showStatus('Местоположение обновлено');
    }

    function handleLocationError(error) {
        let message = 'Не удалось получить местоположение: ';
        
        switch(error.code) {
            case error.PERMISSION_DENIED:
                message += 'Доступ запрещен пользователем';
                break;
            case error.POSITION_UNAVAILABLE:
                message += 'Информация о местоположении недоступна';
                break;
            case error.TIMEOUT:
                message += 'Время запроса истекло';
                break;
            default:
                message += 'Неизвестная ошибка';
        }
        
        showError(message);
    }

    function showStaticMap(lat, lon) {
        // Используем OpenStreetMap для статичной карты
        const mapSize = '600x300';
        const zoom = 15;
        const marker = `pin-s+ff0000(${lon},${lat})`;
        
        const mapUrl = `https://static-maps.yandex.ru/1.x/?ll=${lon},${lat}&z=${zoom}&size=${mapSize}&l=map&pt=${lon},${lat},pm2rdm`;
        
        elements.staticMap.innerHTML = `
            <img src="${mapUrl}" alt="Карта местоположения" style="width:100%;height:100%;object-fit:cover;">
            <div style="position:absolute;bottom:10px;right:10px;background:white;padding:5px;border-radius:5px;font-size:12px;">
                <i class="fas fa-map-marker-alt" style="color:red;"></i> Ваше местоположение
            </div>
        `;
    }

    // ==================== Media Devices API ====================
    async function startCamera() {
        try {
            showStatus('Запрашиваем доступ к камере...');
            
            const constraints = {
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                },
                audio: false
            };
            
            state.cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
            
            // Отображаем видео
            elements.cameraPreview.srcObject = state.cameraStream;
            elements.videoOverlay.classList.add('hidden');
            
            // Получаем информацию о разрешении
            const videoTrack = state.cameraStream.getVideoTracks()[0];
            const settings = videoTrack.getSettings();
            elements.resolution.textContent = `${settings.width}x${settings.height}`;
            elements.cameraStatus.textContent = 'Активна';
            
            // Обновляем UI
            elements.startCameraBtn.disabled = true;
            elements.stopCameraBtn.disabled = false;
            elements.takePhotoBtn.disabled = false;
            elements.recordAudioBtn.disabled = false;
            
            updateStatusBar();
            showSuccess('Камера активирована');
            showStatus('Камера активна');
            
        } catch (error) {
            handleMediaError(error, 'камеру');
        }
    }

    function stopCamera() {
        if (state.cameraStream) {
            state.cameraStream.getTracks().forEach(track => track.stop());
            state.cameraStream = null;
            
            // Очищаем видео элемент
            elements.cameraPreview.srcObject = null;
            elements.videoOverlay.classList.remove('hidden');
            
            // Обновляем UI
            elements.startCameraBtn.disabled = false;
            elements.stopCameraBtn.disabled = true;
            elements.takePhotoBtn.disabled = true;
            elements.cameraStatus.textContent = 'Не активна';
            elements.resolution.textContent = '-';
            
            updateStatusBar();
            showSuccess('Камера выключена');
        }
    }

    function takePhoto() {
        if (!state.cameraStream) return;
        
        const canvas = document.createElement('canvas');
        const video = elements.cameraPreview;
        
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const photoData = {
            id: Date.now(),
            dataUrl: canvas.toDataURL('image/png'),
            timestamp: new Date().toLocaleTimeString()
        };
        
        state.photos.push(photoData);
        updatePhotosGrid();
        showSuccess('Фото сделано!');
        
        // Эффект вспышки
        flashEffect();
    }

    function flashEffect() {
        const flash = document.createElement('div');
        flash.style.position = 'absolute';
        flash.style.top = '0';
        flash.style.left = '0';
        flash.style.width = '100%';
        flash.style.height = '100%';
        flash.style.backgroundColor = 'white';
        flash.style.opacity = '0.8';
        flash.style.zIndex = '1000';
        flash.style.pointerEvents = 'none';
        
        elements.videoOverlay.parentElement.appendChild(flash);
        
        setTimeout(() => {
            flash.style.transition = 'opacity 0.3s';
            flash.style.opacity = '0';
            setTimeout(() => flash.remove(), 300);
        }, 50);
    }

    function updatePhotosGrid() {
        elements.photosGrid.innerHTML = '';
        
        if (state.photos.length === 0) {
            elements.photosGrid.innerHTML = `
                <div class="no-photos">
                    <i class="fas fa-image"></i>
                    <p>Сделайте фото, чтобы оно появилось здесь</p>
                </div>
            `;
            return;
        }
        
        // Показываем последние 6 фото
        const recentPhotos = state.photos.slice(-6).reverse();
        
        recentPhotos.forEach(photo => {
            const photoItem = document.createElement('div');
            photoItem.className = 'photo-item';
            photoItem.innerHTML = `
                <img src="${photo.dataUrl}" alt="Фото ${photo.timestamp}">
                <div class="photo-timestamp">${photo.timestamp}</div>
            `;
            
            photoItem.addEventListener('click', () => {
                // Показываем фото в большем размере
                elements.previewContent.innerHTML = `
                    <div style="text-align:center;">
                        <img src="${photo.dataUrl}" alt="Фото" style="max-width:100%;max-height:400px;border-radius:10px;">
                        <p style="margin-top:10px;color:#666;">Сделано: ${photo.timestamp}</p>
                    </div>
                `;
            });
            
            elements.photosGrid.appendChild(photoItem);
        });
    }

    async function requestAudioAccess() {
        try {
            showStatus('Запрашиваем доступ к микрофону...');
            
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: true,
                video: false 
            });
            
            // Освобождаем поток, нам нужен только доступ
            stream.getTracks().forEach(track => track.stop());
            
            elements.startRecordingBtn.disabled = false;
            showSuccess('Доступ к микрофону получен');
            
        } catch (error) {
            handleMediaError(error, 'микрофон');
        }
    }

    async function startRecording() {
        try {
            state.audioChunks = [];
            state.isRecording = true;
            state.recordingStartTime = Date.now();
            
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            state.audioRecorder = new MediaRecorder(stream);
            
            state.audioRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    state.audioChunks.push(event.data);
                }
            };
            
            state.audioRecorder.onstop = () => {
                const audioBlob = new Blob(state.audioChunks, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(audioBlob);
                
                // Сохраняем для воспроизведения
                state.lastRecordingUrl = audioUrl;
                elements.playRecordingBtn.disabled = false;
                
                // Останавливаем все треки
                stream.getTracks().forEach(track => track.stop());
                
                // Обновляем UI
                elements.startRecordingBtn.disabled = false;
                elements.stopRecordingBtn.disabled = true;
                elements.recordingStatus.textContent = 'Запись завершена';
                
                showSuccess('Аудиозапись сохранена');
            };
            
            // Начинаем запись
            state.audioRecorder.start();
            
            // Обновляем UI
            elements.startRecordingBtn.disabled = true;
            elements.stopRecordingBtn.disabled = false;
            elements.recordAudioBtn.classList.add('recording');
            elements.recordingStatus.textContent = 'Идет запись...';
            
            // Запускаем таймер
            updateRecordingTimer();
            state.recordingTimer = setInterval(updateRecordingTimer, 1000);
            
            // Запускаем визуализатор
            initAudioVisualizer(stream);
            
            showStatus('Идет запись аудио...');
            
        } catch (error) {
            handleMediaError(error, 'запись аудио');
        }
    }

    function stopRecording() {
        if (state.audioRecorder && state.isRecording) {
            state.audioRecorder.stop();
            state.isRecording = false;
            
            // Очищаем таймер
            clearInterval(state.recordingTimer);
            elements.recordAudioBtn.classList.remove('recording');
            
            showSuccess('Запись остановлена');
        }
    }

    function playRecording() {
        if (state.lastRecordingUrl) {
            const audio = new Audio(state.lastRecordingUrl);
            audio.play();
            showStatus('Воспроизводится аудиозапись...');
            
            audio.onended = () => {
                showStatus('Аудиозапись завершена');
            };
        }
    }

    function updateRecordingTimer() {
        if (!state.recordingStartTime) return;
        
        const elapsed = Math.floor((Date.now() - state.recordingStartTime) / 1000);
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        
        elements.recordingDuration.textContent = 
            `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    function initAudioVisualizer(stream) {
        const canvas = elements.audioVisualizer;
        const ctx = canvas.getContext('2d');
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        const source = audioContext.createMediaStreamSource(stream);
        
        source.connect(analyser);
        analyser.fftSize = 256;
        
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
        
        function draw() {
            if (!state.isRecording) return;
            
            requestAnimationFrame(draw);
            
            analyser.getByteFrequencyData(dataArray);
            
            ctx.fillStyle = 'rgb(240, 240, 240)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            const barWidth = (canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;
            
            for(let i = 0; i < bufferLength; i++) {
                barHeight = dataArray[i] / 2;
                
                // Розовый градиент
                const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height);
                gradient.addColorStop(0, '#ff69b4');
                gradient.addColorStop(1, '#ff1493');
                
                ctx.fillStyle = gradient;
                ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
                
                x += barWidth + 1;
            }
        }
        
        draw();
    }

    function handleMediaError(error, device) {
        let message = `Ошибка доступа к ${device}: `;
        
        if (error.name === 'NotAllowedError') {
            message += 'Доступ запрещен пользователем';
        } else if (error.name === 'NotFoundError') {
            message += 'Устройство не найдено';
        } else if (error.name === 'NotReadableError') {
            message += 'Устройство уже используется';
        } else {
            message += error.message;
        }
        
        showError(message);
    }

    // ==================== Утилиты ====================
    function showError(message) {
        console.error('Ошибка:', message);
        elements.errorMessage.textContent = message;
        elements.errorModal.classList.add('active');
        elements.statusMessage.textContent = `Ошибка: ${message.substring(0, 50)}...`;
        elements.statusMessage.style.color = 'var(--error-color)';
        
        // Возвращаем нормальный цвет через 5 секунд
        setTimeout(() => {
            elements.statusMessage.style.color = '';
        }, 5000);
    }

    function showSuccess(message) {
        console.log('Успех:', message);
        elements.successMessage.textContent = message;
        elements.successModal.classList.add('active');
        showStatus(message);
    }

    function showStatus(message) {
        elements.statusMessage.textContent = message;
    }

    function updateStatusBar() {
        // Обновляем статус файлов
        elements.fileStatus.textContent = state.files.length;
        
        // Обновляем статус локации
        elements.locationStatus.textContent = state.locationData ? 'Активна' : 'Не активна';
        
        // Обновляем статус камеры
        elements.cameraStatusIndicator.textContent = state.cameraStream ? 'Вкл' : 'Выкл';
    }

    function loadFromLocalStorage() {
        // Загружаем фото
        const savedPhotos = localStorage.getItem('deviceManagerPhotos');
        if (savedPhotos) {
            state.photos = JSON.parse(savedPhotos);
            updatePhotosGrid();
        }
        
        // Загружаем настройки
        const settings = localStorage.getItem('deviceManagerSettings');
        if (settings) {
            // Можно добавить загрузку других настроек
        }
    }

    function saveToLocalStorage() {
        // Сохраняем фото
        localStorage.setItem('deviceManagerPhotos', JSON.stringify(state.photos));
        
        // Можно добавить сохранение других данных
    }

    // Публичные методы
    return {
        init: init,
        getState: () => ({ ...state }),
        clearFiles: () => {
            state.files = [];
            state.currentFile = null;
            updateFileList();
            elements.previewContent.innerHTML = '<p class="empty-preview">Выберите файл для предпросмотра</p>';
            updateStatusBar();
        }
    };
})();

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    DeviceManager.init();
    
    // Сохраняем данные при закрытии страницы
    window.addEventListener('beforeunload', () => {
        localStorage.setItem('deviceManagerPhotos', JSON.stringify(DeviceManager.getState().photos));
    });
});

// Глобальные функции для обработки ошибок
window.onerror = function(message, source, lineno, colno, error) {
    console.error('Глобальная ошибка:', { message, source, lineno, colno, error });
    DeviceManager.showError(`Произошла ошибка: ${message}`);
    return true;
};