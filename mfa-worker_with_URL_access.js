(() => {
  // src/index.js
  addEventListener("fetch", (event) => {
    event.respondWith(handleRequest(event.request));
  });

  async function handleRequest(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Handle the main page
    if (path === "/") {
      return generateMainPage();
    }

    // Handle API requests for OTP generation
    if (path === "/generate-otp") {
      const params = new URLSearchParams(url.search);
      const secret = params.get("secret");
      
      if (!secret) {
        return new Response(JSON.stringify({ error: "Missing secret parameter" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }
      
      const otp = await generateOTP(secret);
      return new Response(JSON.stringify({ token: otp }), {
        headers: { "Content-Type": "application/json" }
      });
    }

    const userAgent = request.headers.get("user-agent");

    // Check if the user-agent contains "curl"
    if (userAgent && userAgent.includes("curl")) {
      return new Response(await generatePlainText(request), {
        headers: {
          "Content-Type": "text/plain"
        }
      });
    }

    // If user-agent does not contain "curl", proceed with HTML response
    return await generateHtmlResponse(request);
  }

  async function generatePlainText(request) {
    const url = new URL(request.url);
    const secret = url.pathname.substring(1);

    if (!secret) {
      return "Missing secret parameter";
    }

    const otp = await generateOTP(secret);
    return `{"token": "${otp}"}`;
  }

  function generateMainPage() {
    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>TOTP Generator</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 20px;
              background-color: #f5f5f5;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              background: white;
              padding: 20px;
              border-radius: 10px;
              box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            h1 {
              text-align: center;
              color: #333;
              margin-bottom: 30px;
            }
            .input-group {
              margin-bottom: 20px;
            }
            label {
              display: block;
              margin-bottom: 5px;
              color: #666;
            }
            input[type="text"] {
              width: 100%;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 5px;
              font-size: 16px;
              box-sizing: border-box;
            }
            .otp-display {
              text-align: center;
              margin: 20px 0;
              padding: 20px;
              background: #f8f8f8;
              border-radius: 5px;
            }
            .token {
              font-size: 32px;
              font-weight: bold;
              color: #2196F3;
              letter-spacing: 5px;
              margin: 10px 0;
            }
            .timer {
              font-size: 14px;
              color: #666;
              margin-top: 10px;
            }
            .progress-bar {
              width: 100%;
              height: 10px;
              background-color: #eee;
              border-radius: 5px;
              margin-top: 10px;
              overflow: hidden;
            }
            .progress {
              height: 100%;
              background-color: #2196F3;
              width: 100%;
              transition: width 1s linear;
            }
            .copy-btn {
              display: block;
              width: 100%;
              padding: 10px;
              background: #2196F3;
              color: white;
              border: none;
              border-radius: 5px;
              font-size: 16px;
              cursor: pointer;
              transition: background 0.3s;
              margin-top: 20px;
            }
            .copy-btn:hover {
              background: #1976D2;
            }
            .copy-btn:active {
              background: #1565C0;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>TOTP Generator</h1>
            <div class="input-group">
              <label for="secret">Enter Secret Key:</label>
              <input type="text" id="secret" placeholder="Enter your Base32 encoded secret key">
            </div>
            <div id="result" style="display: none;">
              <div class="otp-display">
                <div class="token" id="token">------</div>
                <div class="timer">Time remaining: <span id="countdown">30</span>s</div>
                <div class="progress-bar">
                  <div class="progress" id="progress"></div>
                </div>
              </div>
              <button class="copy-btn" id="copyBtn">Copy Code</button>
            </div>
          </div>
          <script>
            const timeStep = 30;
            let intervalId = null;
            let secret = '';
            let lastCounter = -1; // 添加一个变量来跟踪上一次的计数器值
            
            document.getElementById('secret').addEventListener('input', async (e) => {
              secret = e.target.value.trim();
              if (secret) {
                document.getElementById('result').style.display = 'block';
                await updateToken();
                if (!intervalId) {
                  updateCountdown();
                  intervalId = setInterval(updateCountdown, 1000);
                }
              } else {
                document.getElementById('result').style.display = 'none';
                if (intervalId) {
                  clearInterval(intervalId);
                  intervalId = null;
                }
              }
            });
            
            document.getElementById('copyBtn').addEventListener('click', () => {
              const code = document.getElementById('token').textContent;
              if (code !== '------') {
                navigator.clipboard.writeText(code).then(() => {
                  const btn = document.getElementById('copyBtn');
                  const originalText = btn.textContent;
                  btn.textContent = 'Copied!';
                  setTimeout(() => {
                    btn.textContent = originalText;
                  }, 2000);
                });
              }
            });
            
            async function updateToken() {
              try {
                // Get the latest secret value from input
                const currentSecret = document.getElementById('secret').value.trim();
                if (!currentSecret) {
                  document.getElementById('token').textContent = '------';
                  document.getElementById('result').style.display = 'none';
                  return;
                }
                
                const response = await fetch('/generate-otp?secret=' + encodeURIComponent(currentSecret));
                const data = await response.json();
                
                if (data.error) {
                  document.getElementById('token').textContent = 'Error';
                  return;
                }
                
                document.getElementById('token').textContent = data.token;
                document.getElementById('result').style.display = 'block';
              } catch (error) {
                document.getElementById('token').textContent = 'Error';
              }
            }
            
            function updateCountdown() {
              const epochTime = Math.floor(Date.now() / 1000);
              const currentCounter = Math.floor(epochTime / timeStep);
              const expirationTime = (currentCounter + 1) * timeStep;
              const remainingTime = expirationTime - epochTime;
              
              document.getElementById('countdown').textContent = remainingTime;
              document.getElementById('progress').style.width = (remainingTime / timeStep * 100) + '%';
              
              // 检查计数器是否已经变化，如果变化了就更新令牌
              if (lastCounter !== -1 && lastCounter !== currentCounter) {
                const currentSecret = document.getElementById('secret').value.trim();
                if (currentSecret) {
                  updateToken();
                }
              }
              
              // 更新lastCounter的值
              lastCounter = currentCounter;
              if (remainingTime <= 1) {
                // Get the latest secret value and update token
                const currentSecret = document.getElementById('secret').value.trim();
                if (currentSecret) {
                  updateToken();
                }
              }
            }
          </script>
        </body>
      </html>
    `;

    return new Response(htmlContent, {
      headers: {
        "Content-Type": "text/html"
      }
    });
  }


  async function generateHtmlResponse(request) {
    const url = new URL(request.url);
    const secret = url.pathname.substring(1);
  
    if (!secret) {
      return new Response("Missing secret parameter", { status: 400 });
    }
  
    const loadTime = Math.floor(Date.now() / 1e3);
    const otp = await generateOTP(secret, loadTime);
  
    const htmlContent = `
      <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>TOTP Generator</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              text-align: center;
              padding: 20px;
              max-width: 600px;
              margin: 0 auto;
            }
            .token-container {
              margin: 20px 0;
              padding: 15px;
              border: 1px solid #ddd;
              border-radius: 5px;
              background-color: #f9f9f9;
            }
            .token {
              font-size: 32px;
              font-weight: bold;
              letter-spacing: 2px;
            }
            .timer {
              margin-top: 10px;
              color: #666;
            }
            .progress-bar {
              width: 100%;
              height: 10px;
              background-color: #eee;
              border-radius: 5px;
              margin-top: 10px;
              overflow: hidden;
            }
            .progress {
              height: 100%;
              background-color: #4CAF50;
              width: 100%;
              transition: width 1s linear;
            }
          </style>
        </head>
        <body>
          <h1>TOTP Generator</h1>
          <div class="token-container">
            <div class="token" id="token">${otp}</div>
            <div class="timer">Refreshing in <span id="countdown">30</span> seconds</div>
            <div class="progress-bar">
              <div class="progress" id="progress-bar"></div>
            </div>
          </div>
  
          <script>
            // Constants
            const timeStep = 30;
            const secret = "${secret}";
            
            // Get DOM elements
            const tokenElement = document.getElementById('token');
            const countdownElement = document.getElementById('countdown');
            const progressBar = document.getElementById('progress-bar');
            
            // Update the countdown timer and progress bar
            function updateCountdown() {
              const now = Math.floor(Date.now() / 1000);
              const currentPeriod = Math.floor(now / timeStep);
              const nextRefresh = (currentPeriod + 1) * timeStep;
              const remaining = nextRefresh - now;
              
              // Update countdown text
              countdownElement.textContent = remaining;
              
              // Update progress bar width
              const progressWidth = ((remaining / timeStep) * 100);
              
              // Handle initial load and transitions
              if (!progressBar.style.transition || remaining === timeStep) {
                progressBar.style.transition = 'none';
                progressBar.style.width = progressWidth + '%';
                progressBar.offsetHeight; // Force a reflow
                requestAnimationFrame(() => {
                  progressBar.style.transition = 'width 1s linear';
                });
              } else {
                progressBar.style.width = progressWidth + '%';
              }
              
              // Only update OTP when time is exactly up
              if (remaining <= 0) {
                updateToken();
              }
            }
            
            // Initialize and start the timer
            updateCountdown();
            setInterval(updateCountdown, 1000);
          </script>
        </body>
      </html>
    `;
  
    return new Response(htmlContent, {
      headers: {
        "Content-Type": "text/html"
      }
    });
  }
  

  async function generateOTP(secret, loadTime) {
    const epochTime = Math.floor(Date.now() / 1e3);
    const timeStep = 30;
    let counter = Math.floor(epochTime / timeStep);
    const counterBytes = new Uint8Array(8);
    for (let i = 7; i >= 0; i--) {
      counterBytes[i] = counter & 255;
      counter >>>= 8;
    }
    const key = await crypto.subtle.importKey(
      "raw",
      base32toByteArray(secret),
      { name: "HMAC", hash: { name: "SHA-1" } },
      false,
      ["sign"]
    );
    const hmacBuffer = await crypto.subtle.sign("HMAC", key, counterBytes.buffer);
    const hmacArray = Array.from(new Uint8Array(hmacBuffer));
    const offset = hmacArray[hmacArray.length - 1] & 15;
    const truncatedHash = hmacArray.slice(offset, offset + 4);
    const otpValue = new DataView(new Uint8Array(truncatedHash).buffer).getUint32(0) & 2147483647;
    const otp = (otpValue % 1e6).toString().padStart(6, "0");
    return otp;
  }

  function base32toByteArray(base32) {
    const charTable = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const base32Chars = base32.toUpperCase().split("");
    const bits = base32Chars.map((char) => charTable.indexOf(char).toString(2).padStart(5, "0")).join("");
    const bytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    return new Uint8Array(bytes);
  }

  function calculateRemainingTime(loadTime) {
    const epochTime = Math.floor(Date.now() / 1e3);
    const timeStep = 30;
    const currentCounter = Math.floor(epochTime / timeStep);
    const expirationTime = (currentCounter + 1) * timeStep;
    const remainingTime = expirationTime - epochTime;
    return remainingTime;
  }
})();