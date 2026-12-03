// 目次から移動した項目を、もう一方の案でも開く。
const peerLink = document.querySelector('[data-preview-peer]');
if (peerLink) {
  const destination = new URL(peerLink.href);
  const updatePeerLink = () => {
    destination.hash = location.hash;
    peerLink.href = destination.href;
  };
  addEventListener('hashchange', updatePeerLink);
  updatePeerLink();
}
