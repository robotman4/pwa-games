import sys, shutil
from gradio_client import Client, handle_file
name = sys.argv[1]
c = Client('trellis-community/TRELLIS', verbose=False)
c.predict(api_name='/start_session')
pre = c.predict(handle_file(f'crops/{name}.png'), api_name='/preprocess_image')
shutil.copy(pre, f'glb/{name}-pre.png')
r = c.predict(handle_file(pre), [], 0, 7.5, 12, 3.0, 12, 'stochastic', 0.95, 1024, api_name='/generate_and_extract_glb')
shutil.copy(r[2], f'glb/{name}.glb'); shutil.copy(r[0]['video'], f'glb/{name}.mp4')
print(name, 'ok')
