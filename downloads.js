(() => {
  const tabs = [...document.querySelectorAll('[data-platform]')];
  const versions = {};
  const platforms = {
    windows: ['Windows', '当前稳定通道', 'WINDOWS 10 / 11 · X64'],
    macos: ['macOS', '开发预览通道', 'MACOS 15+ · APPLE SILICON'],
  };
  const channel = (tab) => tab.dataset.platform === 'mac' ? 'macos' : 'windows';

  function showHeader(platform) {
    const [name, label, arch] = platforms[platform];
    document.querySelector('#platform-label').textContent = name;
    document.querySelector('#channel-label').textContent = label;
    document.querySelector('#platform-arch').textContent = arch;
    document.querySelector('#version-label').textContent = versions[platform] ?? '读取中';
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => showHeader(channel(tab))));

  async function readManifest(platform) {
    const status = document.querySelector('#' + platform + '-status');
    try {
      const response = await fetch('downloads/' + platform + '/latest.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Download list unavailable');
      const release = await response.json();
      if (!/^v\d+\.\d+\.\d+(?:-[a-f0-9]{12})?$/.test(release.version)) {
        throw new Error('Invalid release version');
      }
      const packages = ['sender', 'receiver'].map((role) => {
        const item = release.packages[role];
        const version = release.version.split('-')[0];
        const suffix = platform === 'windows' ? 'windows-x64-setup.exe' : 'macos-arm64-preview.zip';
        const name = 'data-collector-' + role + '-' + version + '-' + suffix;
        if (item.name !== name || !/^[a-f0-9]{64}$/.test(item.sha256) || !Number.isSafeInteger(item.size) || item.size <= 0) {
          throw new Error('Invalid installer metadata');
        }
        return [role, item];
      });
      for (const [role, item] of packages) {
        const link = document.querySelector('[data-package="' + platform + '-' + role + '"]');
        link.href = 'downloads/' + platform + '/' + release.version + '/' + item.name;
        link.download = item.name;
        link.removeAttribute('aria-disabled');
        const copy = link.parentElement.querySelector('[data-sha]');
        if (copy) {
          copy.dataset.sha = item.sha256;
          copy.disabled = false;
          copy.previousElementSibling.textContent = (item.size / 1e6).toFixed(1) + ' MB · SHA-256';
        }
      }
      versions[platform] = release.version;
      const details = document.querySelector('#' + platform + '-release');
      details.href = 'downloads/' + platform + '/latest.json';
      details.textContent = '查看版本清单 ↗';
      details.hidden = false;
      status.textContent = platform === 'windows'
        ? 'Windows 稳定版 · ' + release.version
        : 'Apple Silicon 开发预览 · ' + release.version + ' · 尚未公证';
    } catch {
      versions[platform] = '暂不可用';
      status.textContent = '暂时无法读取下载版本，请稍后刷新页面。';
    }
    const selected = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
    if (selected && channel(selected) === platform) showHeader(platform);
  }

  Object.keys(platforms).forEach(readManifest);
})();
