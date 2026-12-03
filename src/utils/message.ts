type MessageType = 'success' | 'error' | 'warning' | 'info';

interface MessageOptions {
  duration?: number;
}

class Message {
  private container: HTMLElement | null = null;

  private createContainer() {
    if (this.container) return this.container;
    const el = document.createElement('div');
    el.className = 'custom-message-container';
    document.body.appendChild(el);
    this.container = el;
    return el;
  }

  private createMessage(type: MessageType, text: string, options?: MessageOptions) {
    const container = this.createContainer();
    const message = document.createElement('div');
    message.className = `custom-message ${type}`;
    message.textContent = text;
    container.appendChild(message);

    requestAnimationFrame(() => message.classList.add('show'));

    const duration = options?.duration ?? 3000;
    setTimeout(() => {
      message.classList.remove('show');
      message.classList.add('hide');
      message.addEventListener('transitionend', () => {
        message.remove();
        if (container.childElementCount === 0) {
          container.remove();
          this.container = null;
        }
      });
    }, duration);
  }

  success(text: string, options?: MessageOptions) {
    this.createMessage('success', text, options);
  }
  error(text: string, options?: MessageOptions) {
    this.createMessage('error', text, options);
  }
  warning(text: string, options?: MessageOptions) {
    this.createMessage('warning', text, options);
  }
  info(text: string, options?: MessageOptions) {
    this.createMessage('info', text, options);
  }
}

const message = new Message();
export default message;
