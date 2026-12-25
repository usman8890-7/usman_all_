$ssh_cmd = 'curl -m 10 -I https://api.binance.com/api/v3/time && curl -m 10 -I https://fapi.binance.com/fapi/v1/time'
ssh -o StrictHostKeyChecking=no -i "$PSScriptRoot\vps_key.pem" ubuntu@84.235.255.107 $ssh_cmd
